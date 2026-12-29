# eleventy-theme-parent

A minimal proof of concept for WordPress-style parent/child theming in [Eleventy](https://www.11ty.dev/) 3. This package is the parent theme. See [eleventy-theme-child](https://github.com/joshbuchea/eleventy-theme-child) for a site that uses it.

```text
parent package defaults + child allowlisted overrides → generated .theme/ → Eleventy → dist/
```

## Installation

Requires Node.js 22 or later and Eleventy 3. Install a tagged release:

```bash
npm install @11ty/eleventy "github:joshbuchea/eleventy-theme-parent#v0.1.0"
```

```json
"@joshbuchea/eleventy-theme-parent": "github:joshbuchea/eleventy-theme-parent#v0.1.0"
```

Always pin a tag, never a branch. npm 12 blocks Git dependencies by default, so add this to your project's `.npmrc`:

```ini
allow-git=root
```

## Usage

Stage the theme before every build or dev server run:

```js
// scripts/stage-theme.js
import { fileURLToPath } from "node:url";
import { stageTheme } from "@joshbuchea/eleventy-theme-parent";

await stageTheme({
  rootDir: fileURLToPath(new URL("../", import.meta.url)),
  targetDir: ".theme",
  overridesDir: "theme",
});
```

Then register it:

```js
// eleventy.config.js
import { registerTheme } from "@joshbuchea/eleventy-theme-parent";

export default function (eleventyConfig) {
  registerTheme(eleventyConfig, { themeDir: ".theme" });
  eleventyConfig.setOutputDirectory("dist");
}
```

## API

### `registerTheme(eleventyConfig, options)`

Call it **directly** in your config function, not through `addPlugin()`: Eleventy does not let plugins set directories.

| Option | Default | Description |
| --- | --- | --- |
| `themeDir` | `".theme"` | Staged theme directory, relative to the project root |
| `inputDir` | `"src"` | Content directory, relative to the project root |

It:

- sets the input directory to `inputDir`, includes to `themeDir`, and layouts to `themeDir/layouts` (don't override these);
- copies `themeDir/assets` to `assets/` in the output;
- adds the `readableDate` filter (long `en-US` date, UTC);
- adds the `posts` collection: Markdown files under `inputDir/posts/`, newest first.

Use layouts as `layout: base.njk` or `layout: post.njk`, and partials as `{% include "partials/header.njk" %}`.

### `stageTheme(options)`

Deletes and recreates the target directory: parent defaults first, then child overrides.

| Option | Default | Description |
| --- | --- | --- |
| `rootDir` | `process.cwd()` | Project root; pass it explicitly to be independent of the working directory |
| `targetDir` | `".theme"` | Generated output |
| `overridesDir` | `"theme"` | Child overrides; may be absent |

Returns `{ targetDir, overrides }`, where `overrides` lists the overridden or added files.

It throws, naming the offending path, for:

- anything at the top of `overridesDir` other than the allowlisted directories (including stray files such as `.DS_Store`);
- symlinks, `..` segments, paths outside `rootDir`, or paths inside `node_modules`;
- replacing a file with a directory or vice versa;
- a non-empty `targetDir` that `stageTheme` did not create (identified by a `.theme-staged` marker file).

## Overriding a file

Only these paths can be overridden:

```text
layouts/
partials/
assets/
```

Put a file in the child's `theme/` at the same relative path as the parent's. `theme/partials/header.njk` replaces the parent's `partials/header.njk`; everything else is inherited. Replacement is per file, not merged. New files under allowlisted directories are added.

## Site data

Define `site` in your content's `_data/` directory. The full contract:

```js
{
  title: "Example Site",
  description: "Example description",
  navigation: [
    { label: "Home", url: "/" },
    { label: "About", url: "/about/" }
  ],
  author: {
    name: "Example Author"
  }
}
```

The default layouts use `title`, `description`, `navigation[].label`, `navigation[].url`, and `author.name`. All are optional. A missing `title` renders as "Example Site"; other missing fields are omitted. Page front matter `title` and `description` take precedence in `<head>`.

## Theme files vs. site content

Theme files (layouts, partials, assets) control presentation and are staged into `.theme/`. Content and data (`src/`) belong to the site. They are never staged, and upgrading the parent does not touch them.

## Upgrading

1. Read the [changelog](CHANGELOG.md).
2. Change the tag in the child's `package.json`, for example by running `npm install "github:joshbuchea/eleventy-theme-parent#vX.Y.Z"`.
3. Compare each file in `theme/` with its new parent version; overrides don't receive parent changes.
4. Run your tests and build, then commit `package.json` and `package-lock.json`.

## Why nothing is written to `node_modules`

`node_modules` is disposable: `npm ci` deletes it, and modifying installed packages makes builds depend on hidden local state. Staging into `.theme/` leaves the package untouched and the result reproducible.

## Publishing to npm

Publishing this parent as an npm package is the preferred long-term option. It is **not published yet**. Once it is, replace the Git dependency with a normal semver one:

```bash
npm install @joshbuchea/eleventy-theme-parent@^0.1.0
```

No code changes are needed because the package name is the same, and `allow-git` can be removed.

## Development

```bash
npm ci
npm test
```
