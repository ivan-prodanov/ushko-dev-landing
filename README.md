# Ushko — landing page

The public landing page of Ushko, the ear of the agent farm, as a static site: plain HTML, CSS and
JavaScript, with no build step and no server behind it.

| File          | What it is                                                         |
| ------------- | ------------------------------------------------------------------ |
| `index.html`  | The page                                                           |
| `landing.css` | Its styles                                                         |
| `landing.js`  | The "one agent's hour" animation, scroll reveals and header        |
| `farm.js`     | The 3D agent farm in the hero (three.js, loaded from jsDelivr)     |
| `.nojekyll`   | Tells GitHub Pages to serve the files as they are                  |

The page also loads its fonts from Google Fonts. If three.js cannot load, or the browser has no
WebGL, the hero shows a still drawing of the farm instead.

## Publish on GitHub Pages

1. Push this folder to a GitHub repository, with these files at the repository root.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick the branch
   (for example `main`) and the `/ (root)` folder, and save.

The site appears at `https://<owner>.github.io/<repository>/` a minute or so later. Every path in
the page is relative, so it works there as well as on a custom domain.

## Run it locally

Opening `index.html` straight from disk will not run the scripts, because browsers do not load
JavaScript modules from `file://`. Serve the folder with any static file server, for example:

```powershell
npx serve
```

Then open the address it prints.

## Where it came from

`dotnet/src/Ushko/wwwroot/` in the Ushko repository, where the app serves the same page at `/`.
That version also has Sign in buttons, shows whether the service is up, and shows live numbers to
a signed-in visitor. This static copy leaves all three out.
