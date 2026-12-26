const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const htmlFiles = fs
  .readdirSync(root)
  .filter((file) => file.endsWith(".html"));
const htmlByFile = Object.fromEntries(
  htmlFiles.map((file) => [file, fs.readFileSync(path.join(root, file), "utf8")]),
);
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "assets", "css", "style.css"), "utf8");
const js = fs.readFileSync(path.join(root, "assets", "js", "main.js"), "utf8");
const homepageCss = fs.readFileSync(path.join(root, "assets", "css", "homepage.css"), "utf8");
const businessHtml = htmlByFile["b2b-solutions.html"];
const sustainabilityHtml = htmlByFile["sustainability-policy.html"];
const formAction = (source) => source.match(/<form\b[^>]*\baction="([^"]+)"/i)?.[1];

const allHtml = Object.values(htmlByFile).join("\n");
const placeholderPattern = /\[(?:Insert|Your|Company|Email|Contact)[^\]]*\]|YOUR_|TODO|TBD/i;
const genericAltText = new Set(["image", "photo", "service", "our team", "team", "placeholder"]);
const imageTags = Object.entries(htmlByFile).flatMap(([file, source]) =>
  Array.from(source.matchAll(/<img\b[^>]*>/gi)).map((match) => ({ file, tag: match[0] })),
);
const failedImageAlts = imageTags.filter(({ tag }) => {
  const altMatch = tag.match(/\balt=(["'])(.*?)\1/i);
  if (!altMatch) return true;
  const alt = altMatch[2].trim();
  if (!alt) return true;
  return genericAltText.has(alt.toLowerCase());
});
const yearIssues = Object.entries(htmlByFile).filter(([, source]) =>
  source.includes("data-year") && !source.includes("<span data-year>2026</span>"),
);
const headingIssues = Object.entries(htmlByFile).flatMap(([file, source]) => {
  const levels = Array.from(source.matchAll(/<h([1-6])\b/gi), (match) => Number(match[1]));
  const issues = [];
  if (levels.filter((level) => level === 1).length !== 1) {
    issues.push(`${file}: expected exactly one h1`);
  }
  for (let index = 1; index < levels.length; index += 1) {
    if (levels[index] > levels[index - 1] + 1) {
      issues.push(`${file}: heading jumps from h${levels[index - 1]} to h${levels[index]}`);
    }
  }
  return issues;
});
const internalLinkIssues = Object.entries(htmlByFile).flatMap(([file, source]) =>
  Array.from(source.matchAll(/<a\b[^>]*\bhref=(['"])(.*?)\1/gi)).flatMap((match) => {
    const href = match[2];
    if (/^(?:https?:|mailto:|tel:|javascript:)/i.test(href)) return [];
    const [pathname, fragment] = href.split("#", 2);
    const [rawPath, search] = pathname.split("?", 2);
    const targetFile = !rawPath
      ? file
      : rawPath === "/"
        ? "index.html"
        : decodeURIComponent(rawPath.replace(/^\//, ""));
    const target = htmlByFile[targetFile];
    if (!target) return [`${file}: missing target ${href}`];
    const service = new URLSearchParams(search).get("service");
    if (service && !target.includes(`data-topic="${service}"`)) {
      return [`${file}: missing quote topic ${service}`];
    }
    if (fragment && !new RegExp(`\\bid=["']${fragment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["']`).test(target)) {
      return [`${file}: missing fragment ${href}`];
    }
    return [];
  }),
);
const nonModernImages = imageTags.filter(({ tag }) => {
  const src = tag.match(/\bsrc=(['"])(.*?)\1/i)?.[2] || "";
  return src && !/\.(?:svg|webp|avif)(?:[?#].*)?$/i.test(src);
});
const jsonLdBlocks = Array.from(
  html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi),
  (match) => JSON.parse(match[1]),
);
const schemaTypes = new Set(
  jsonLdBlocks.flatMap((block) => {
    const entries = block["@graph"] || [block];
    return entries.flatMap((entry) => Array.isArray(entry["@type"]) ? entry["@type"] : [entry["@type"]]);
  }),
);

const salesPages = [
  "index.html", "b2b-solutions.html", "contact.html", "materials-selection.html",
  "product-design-prototyping.html", "small-batch-manufacturing.html",
];
const commercialPages = salesPages.map((file) => htmlByFile[file]);
const serviceSchemas = salesPages.filter((file) => !["index.html", "contact.html"].includes(file))
  .map((file) => {
    const source = htmlByFile[file];
    const json = source.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    const schema = json && JSON.parse(json[1]);
    return schema && schema["@type"] === "Service" &&
      schema.provider?.["@id"] === "https://ecoprintinnovations.co.uk/#business" &&
      schema.url === "https://ecoprintinnovations.co.uk/" + file &&
      source.includes(`rel="canonical" href="${schema.url}"`);
  });
const checks = [
  ["service schema uses the business and canonical page", serviceSchemas.every(Boolean)],
  ["commercial pages retain a quote and retail route", commercialPages.every((source) =>
    source.includes("Request a quote") && source.includes('href="https://www.ebay.co.uk/str/ecoprintinnovations"'))],
  ["enquiries retain required fields, consent, file links and the honeypot", [html, htmlByFile["contact.html"]].every((source) =>
    ["first_name", "surname", "email", "description", "service", "consent"].every((field) =>
      new RegExp(`name="${field}"[^>]*\\brequired\\b`).test(source)) &&
      source.includes('name="botcheck"') && source.includes('name="file_link" type="url"') &&
      source.includes('name="quantity"') && source.includes('name="redirect"'))],
  ["all static HTML has no obvious placeholders", !placeholderPattern.test(allHtml)],
  ["all dynamic year fallbacks show 2026", yearIssues.length === 0],
  ["year script updates every data-year element", js.includes("querySelectorAll('[data-year]')")],
  ["all image tags have descriptive alt text or intentional decorative blanks", failedImageAlts.length === 0],
  ["production homepage is indexable and canonical", !/noindex/i.test(html) && html.includes('rel="canonical" href="https://ecoprintinnovations.co.uk/"')],
  ["homepage metadata describes the new service", /<title>[^<]*Product Design[^<]*Materials[^<]*Rapid Manufacturing/i.test(html) && /<meta\s+name="description"\s+content="[^"]*materials expertise[^"]*prototyping/i.test(html)],
  ["homepage describes all five capabilities", ["Solve the problem", "Design the solution", "Choose the materials", "Prototype and refine", ">Manufacture<"].every((label) => html.includes(label))],
  ["project routes match selectable topics", Array.from(html.matchAll(/data-project="([^"]+)"/g), (match) => match[1]).every((topic) => html.includes(`<option>${topic}</option>`)) && Array.from(html.matchAll(/data-project=/g)).length === 5],
  ["impact reporting is accessible on its policy page", sustainabilityHtml.includes("2025 Impact Reporting") && sustainabilityHtml.includes("not published because the underlying measurements have not been independently assured")],
  ["B2B page preserves the responsive material comparison", businessHtml.includes('class="material-table"') &&
    businessHtml.includes("homepage-development.css") &&
    fs.readFileSync(path.join(root, "assets/css/homepage-development.css"), "utf8").includes(".material-table td::before")],
  ["B2B FAQ covers files lead times limitations and NDAs", ["Which file formats", "typical lead times", "safety-critical parts", "work under an NDA"].every((label) => businessHtml.includes(label))],
  ["homepage schema includes Organization LocalBusiness and Service", ["Organization", "LocalBusiness", "Service"].every((type) => schemaTypes.has(type))],
  ["all pages have one h1 and logical heading levels", headingIssues.length === 0],
  ["all internal links and fragments resolve", internalLinkIssues.length === 0],
  ["all HTML image assets use SVG WebP or AVIF", nonModernImages.length === 0],
  ["both enquiry forms use the same live endpoint and feedback", formAction(html) === "https://api.web3forms.com/submit" && formAction(html) === formAction(htmlByFile["contact.html"]) && js.includes("is-success") && js.includes("is-error") && [html, htmlByFile["contact.html"]].every((source) => source.includes("data-form-status"))],
  ["homepage contains no mockup-only controls", !/preview your enquiry|website concept|local-only|<dialog\b/i.test(html)],
  ["homepage uses simple illustrative products", ["example-knob.webp", "example-bracket.webp", "example-holder.webp"].every((asset) => html.includes(asset))],
  ["homepage restores the established brand logo", html.includes("logo-brand.webp")],
  ["homepage labels examples honestly", html.includes("Illustrative examples, not completed customer projects")],
  ["historic homepage fragments still resolve", ["applications", "solutions", "case-studies", "services", "development", "workflow", "b2b", "brief", "impact"].every((id) => html.includes(`id="${id}"`))],
  ["both stylesheets support reduced motion", /prefers-reduced-motion:\s*reduce/.test(css) && /prefers-reduced-motion:\s*reduce/.test(homepageCss)],
];

const failed = checks.filter(([, passed]) => !passed);

if (failed.length) {
  console.error("Homepage static verification failed:");
  for (const [name] of failed) {
    console.error(`- ${name}`);
  }
  if (failedImageAlts.length) {
    console.error("Image alt issues:");
    for (const issue of failedImageAlts) {
      console.error(`- ${issue.file}: ${issue.tag}`);
    }
  }
  if (yearIssues.length) {
    console.error("Year fallback issues:");
    for (const [file] of yearIssues) {
      console.error(`- ${file}`);
    }
  }
  if (headingIssues.length) {
    console.error("Heading issues:");
    for (const issue of headingIssues) console.error(`- ${issue}`);
  }
  if (internalLinkIssues.length) {
    console.error("Internal link issues:");
    for (const issue of internalLinkIssues) console.error(`- ${issue}`);
  }
  if (nonModernImages.length) {
    console.error("Non-modern image issues:");
    for (const issue of nonModernImages) console.error(`- ${issue.file}: ${issue.tag}`);
  }
  process.exit(1);
}

console.log("Homepage static verification passed.");
