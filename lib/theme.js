import path from "node:path";

function projectPath(value, name) {
  const normalized = path.posix.normalize(String(value).replaceAll("\\", "/"));
  if (
    !value ||
    path.posix.isAbsolute(normalized) ||
    path.win32.isAbsolute(String(value)) ||
    normalized === "." ||
    normalized.split("/").includes("..")
  ) {
    throw new Error(`registerTheme: ${name} must be a relative path inside the project, got "${value}"`);
  }
  return normalized.replace(/\/$/, "");
}

export function readableDate(value) {
  const date = new Date(value ?? NaN);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(date);
}

/**
 * Configure Eleventy to use a staged theme. Call this directly from your config
 * function: Eleventy does not allow directories to be set through addPlugin().
 */
export function registerTheme(eleventyConfig, options = {}) {
  if (eleventyConfig.isPluginExecution?.()) {
    throw new Error("registerTheme must be called directly: registerTheme(eleventyConfig), not via addPlugin().");
  }

  const themeDir = projectPath(options.themeDir ?? ".theme", "themeDir");
  const inputDir = projectPath(options.inputDir ?? "src", "inputDir");
  // Eleventy resolves includes and layouts relative to the input directory.
  const includes = path.posix.relative(inputDir, themeDir);

  eleventyConfig.setInputDirectory(inputDir);
  eleventyConfig.setIncludesDirectory(includes);
  eleventyConfig.setLayoutsDirectory(`${includes}/layouts`);

  eleventyConfig.addPassthroughCopy({ [`${themeDir}/assets`]: "assets" });
  eleventyConfig.addFilter("readableDate", readableDate);
  eleventyConfig.addCollection("posts", (collectionApi) =>
    collectionApi
      .getFilteredByGlob(`${inputDir}/posts/**/*.md`)
      .sort((a, b) => b.date - a.date),
  );
}
