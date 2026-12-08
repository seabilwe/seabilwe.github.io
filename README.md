# Seabilwe P.L. Tilodi, Portfolio

GIS and Earth Observation · Capacity building · Geospatial data governance · Open source

Live site: [seabilwe.github.io](https://seabilwe.github.io)

## Structure

```
index.html            Home: hero, globe, skills overview, selected work
about.html            Bio, photo carousel, experience and education timeline
work.html             Projects, talks and a map of where the work has been
skills.html           Skill groups and the projects behind them
blogs.html            Writing, talks and the maps gallery
map-population.html   Interactive "Where the World Lives, 2025" map
map-who-holds-the-tap.html  "Who Holds the Tap?" Africa shared-rivers map series
map-re-site-za.html   "RE-SITE ZA" Northern Cape solar suitability map series
map-zimbabwe-national-parks.html  Zoomable Zimbabwe national parks map
map-frost-watch-za.html  "FROST-WATCH ZA" Free State winter frost story map (MSc re-run)
assets/js/frost-watch.js, assets/css/frost-watch.css  Its story, charts and pixel read-outs; data in assets/maps/frost-watch-za/
assets/js/story-map.js, assets/css/story-map.css  Interactive theme viewer, zoomable map and sheet carousel
assets/maps/          Web layers for the interactive maps (theme images, click data, GeoJSON)
maps.html             Redirects to the maps gallery on blogs.html
contact.html          Formspree contact form
license.html          Usage terms and citation guide
assets/css/site.css   One stylesheet for every page ("Survey Sheet" brand)
assets/js/            Shared behaviour, globe and project map
assets/img/           Logo mark, favicon, contour band, photos and thumbnails
assets/images/        Portrait and full-size map images
population-map.*      Leaflet code for the population map
tiles/, data/         Tiles and cities for the population map
```

## Deploy

GitHub Pages builds the live site directly from `main`, so merging to `main` publishes it.

The workflows in `.github/workflows/` publish production, staging and PR previews to the `gh-pages` branch. While the Pages source is `main`, the staging and preview links return 404. To use them, set the Pages source to `gh-pages`.

## Local preview

```bash
python -m http.server 4000
```

## Adding a page

Copy an existing page, rename it, change the title, h1 and intro, and add it to the nav block on every page.
