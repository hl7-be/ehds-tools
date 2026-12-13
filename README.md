# ehds-tools

The EHDS logical models and profiles next to the Belgian ones: a site with the layout of the
CareSets tool, showing every model as a tree, a PlantUML (modelgram) diagram and a UML class
diagram, the mappings to the Belgian models with their remarks, and mapping progress over time.
It is built as a static site, published on GitHub Pages and previewed locally.

| Tab | What it shows |
|---|---|
| **Models** | EHDS and Belgian models and profiles, as a table or gallery, grouped by composition (the models that matter first), package, side or status, filtered by role. Each model opens with a **tree view**, the **PlantUML (modelgram)** diagram, the **UML class diagram**, the **PlantUML source** of both, and the **JSON**, plus its mappings. |
| **Mappings** | Per EHDS model: the Belgian model it is mapped to, how much is mapped, has no equivalent or is open, the remarks, and whether either model changed since the mapping. Each mapping opens with both diagrams side by side, or the **mapping diagram**, and every line. |
| **Progress** | Elements decided over time (from the git history of `mappings/`), for all models, the focus and section models, or one composition, with the events where a mapping started or moved to another model version. |
| **Profiles** | The same comparison for profiles, once the EHDS repository publishes them. |

## Running it

```sh
npm install        # also downloads vendor/plantuml.jar
npm run fetch      # EHDS and Belgian models -> data/
npm start          # builds site/ and opens http://localhost:8080 in Firefox
```

Requirements: Node 20+, Java 17+ for the diagrams (without it they are rendered on plantuml.com),
SUSHI (`npm i -g fsh-sushi`) only when the EHDS models are built from source.

| Command | Does |
|---|---|
| `node src/cli.js fetch [--only ehds\|be]` | Fetch both sides (or one) into `data/` |
| `node src/cli.js render` | Write the PlantUML of every model and render the SVGs (cached in `.cache/diagrams`) |
| `node src/cli.js new-mapping <EHDS id> --target <Belgian id>` | Start a mapping CSV (and its ConceptMap) |
| `node src/cli.js maps [--check] [--remap <csv>]` | Generate the ConceptMaps from the mapping CSVs, or check them |
| `node src/cli.js compare [--format md\|json] [--profiles]` | The comparison, in the terminal |
| `node src/cli.js progress` | Progress over time, as JSON |
| `node src/cli.js compositions` | Where each EHDS model is placed: focus, section, supporting, component |
| `node src/cli.js site [--fetch]` | Build `site/` (renders, compares, progress) |
| `node src/cli.js serve [--open] [--fetch] [--port n]` | Build and preview on localhost |

## Configuration

[ehds-tools.config.json](ehds-tools.config.json):

| Setting | Meaning | Env variable | Option |
|---|---|---|---|
| `ehds.url` | GitHub repository of the EHDS models (a `/tree/<ref>` URL also works) | `EHDS_SOURCE_URL` | `--url` |
| `ehds.ref` | branch, tag or commit; `null` = default branch | `EHDS_SOURCE_REF` | `--ref` |
| `ehds.mode` | `auto`, `published` or `source` (below) | `EHDS_SOURCE_MODE` | `--mode` |
| `ehds.packageUrl` | use this `package.tgz` instead of looking for one | `EHDS_PACKAGE_URL` | `--package` |
| `ehds.kinds`, `belgian.kinds` | `logical`, `profile` | | |
| `belgian.sources` | the Belgian packages - the same list as the CareSets tool's `caresets.json` | | |
| `output` | fetched data | `EHDS_OUTPUT` | `-o` |
| `site` | built site | | `--site` |
| `mappings.dir` | the ConceptMaps | `EHDS_MAPPINGS` | `--mappings` |
| `mappings.canonical` | base url of new ConceptMaps | | |
| `mappings.groupers` | grouping elements never mapped (below), e.g. `["EHDSDataSet.header"]` | | |
| `compositions` | the compositions file (below), default `compositions.json` | | |

Options override environment variables, which override the file.

EHDS modes: **published** reads the IG's built package (`build.fhir.org/ig/<owner>/<repo>/package.tgz`,
or `/branches/<ref>/`, then GitHub Pages); **source** builds the commit with SUSHI (for branches that
are not built, or when the build is behind - the fetch warns when the package is older than the
latest commit); **auto** (default) tries published, then source.

Belgian sources, as in `caresets.json`: `release` (`packageId`, `version` "latest" or a specific
one), `ci` (`from` = a build.fhir.org address, or `repo` + `branch`), `url` (one
StructureDefinition), `file` (`path`: one StructureDefinition on disk, for a model that is not
published yet). Optional: `package` (grouping label), `names` (only these). When the same
model comes from two sources, the first one listed prevails; the other is shown as a variant.

[models/BeModelCareSetRecord.json](models/BeModelCareSetRecord.json) is such a model: a **dummy**
of the common class of the Belgian CareSet records (identifier, patient, recordedDate, recorder,
status, category, note), designed but not implemented in any IG. It stands in for the Belgian
counterpart of `EHDSDataSet`, so that the header every EHDS model inherits is mapped once
(`EHDSDataSet--BeModelCareSetRecord.csv`); the header lines of the other mappings point to it.

## Compositions

Not every EHDS model matters on its own: `EHDSHumanName` is a building block, the Patient Summary
is what is exchanged. [compositions.json](compositions.json) gives every EHDS model a role:

| Role | Which models |
|---|---|
| **Focus** | the `focus` models of a composition, e.g. `EHDSPatientSummary`, `EHDSMedicationPrescription`, `EHDSMedicationDispense` |
| **Section** | the first-level sections of a focus model: `"sections": "auto"` reads its `Section: ...` elements and the models in them (Alerts → `EHDSAlert`, Medical problems → `EHDSCondition`, ...); or list them, `["EHDSX", { "title": "...", "models": [...] }]` |
| **Component** | listed in `components`: building blocks such as `EHDSHumanName`, `EHDSAddress` - listed after the supporting models on the Models tab |
| **Supporting** | every other EHDS model |

`tags` adds free tags per model (EHDS or Belgian name), shown as `#tag` and searchable on the
Models tab. A Belgian model takes the role of the EHDS model mapped to it. The roles sort and
group the Models and Mappings tabs, and the Progress tab charts each composition on its own.
`node src/cli.js compositions` shows the result, and names configured models that do not exist.

## Mappings

Written as CSV in [mappings/](mappings/), as in the CareSets IGs - one file per EHDS model and
Belgian model, `<EHDSModel>--<BeModel>.csv` (double dash: Belgian names can contain `-`):

| Column | Means |
|---|---|
| `sourceCode` | the EHDS element id, e.g. `EHDSCondition.onsetDate` |
| `sourceDisplay` | its description (filled in when the CSV is started) |
| `relationship` | `equivalent`, `equal`, `wider`, `subsumes`, `narrower`, `specializes`, `inexact`, `relatedto` = **mapped**; `unmatched` = **no Belgian equivalent**; empty = **still open** |
| `targetCode` | the Belgian element id; empty when unmatched or open |
| `targetDisplay` | optional |
| `comment` | the remark on that line (on an open line too) |

An EHDS element mapped to two Belgian elements has two rows. The CSV opens in Excel; keep it
UTF-8 and comma separated.

**Groupers** are never mapped: elements that only group others, such as the `header` every EHDS
model inherits from `EHDSDataSet` (its elements - subject, identifier, ... - are mapped, the
header itself is not). List them in `mappings.groupers` in the config; an element inherited from a
listed one (its snapshot `base.path`) is a grouper too, so `EHDSDataSet.header` covers
`EHDSCondition.header` and the others. Groupers get no row in a new CSV, are not counted (mapped,
open, coverage, progress), show as "grouping element" in the lines on the site, and a CSV row on
one is an error in `maps` (when the models are fetched).

```sh
node src/cli.js new-mapping EHDSCondition --target BeModelProblem   # the CSV, every EHDS element open
# fill in relationship, targetCode, comment
node src/cli.js maps                                                # -> mappings/generated/ConceptMap-EHDSCondition--BeModelProblem.json
```

`maps` turns each CSV into an R4 ConceptMap in `mappings/generated/` - commit it with the CSV;
never edit it by hand. It records:

- the model versions the mapping was made against (`sourceCanonical` / `targetCanonical`,
  `url|version`): set when the mapping starts, kept on later runs. After checking a mapping
  against a newer model, `maps --remap EHDSCondition--BeModelProblem.csv` moves it to the current
  versions.
- `date`: when the content of the CSV last changed.

`maps` also warns about element ids that are not in the models, and EHDS elements missing from the
CSV (they count as open). `maps --check` writes nothing and fails when a CSV has a format error or
a ConceptMap is out of date with its CSV - the GitHub workflow runs it on every build. On the site,
each mapping links to its CSV (download, and edit on GitHub).

Hand-written ConceptMaps (JSON, R4 or R5) anywhere in `mappings/` are read as well.

**Mapping diagram**: on the site, each mapping can also be shown as one diagram - the EHDS model
and the Belgian model as element trees, an arrow from each mapped EHDS element to its Belgian
element: solid when mapped, dashed when partial (`inexact`) or still to confirm (`*TODO*` in the
comment), grey when not mapped, groupers in italics. Its PlantUML can be downloaded.

**Model changed**: a mapping is flagged when a model's version differs from the one recorded, or
the model was published after the ConceptMap's `date`. **Problems** lists mapped elements that do
not exist (any more) on either side, Belgian models that were not fetched, and ConceptMaps whose
source is not an EHDS model.

## Progress

Every commit that changes `mappings/` is one point (its commit date), plus uncommitted changes;
it reads the ConceptMaps of that commit, so commit the generated ones with their CSV.
Each point is compared with today's models; the chart shows elements mapped, with no equivalent
and open, out of all EHDS logical models or only the mapped ones. When a ConceptMap starts, or its
recorded model versions change, that is an event on the chart. So commit mapping work as you go.

## Profiles

Fetched with the models on both sides (`kinds`). Map an EHDS profile to a Belgian one with a
CSV exactly like a model (element ids of the profiles); they show on the Profiles tab.

## On GitHub

[.github/workflows/models.yml](.github/workflows/models.yml) fetches, renders, compares and
publishes the site on GitHub Pages - daily, on push to `main`, or on demand with a ref and mode.
Enable Pages with source "GitHub Actions" in the repository settings.

## Layout

```
src/
  cli.js              commands
  config.js           configuration
  github.js           GitHub repository -> published package URLs, commit
  ehds-source.js      EHDS side: published package or SUSHI build
  belgian-source.js   Belgian side: release / ci / url (as caresets.json)
  catalog.js          catalog entries: kind, stage, variants
  fetch.js            both sides -> data/catalog.json + StructureDefinitions
  diagrams/
    modelgram.js      StructureDefinition -> PlantUML, modelgram style (from CareSets)
    mapping.js        mapping -> PlantUML: both models, an arrow per mapping line
    uml.js            StructureDefinition -> PlantUML UML class diagram
    plantuml.js       PlantUML -> SVG (local jar, batched; plantuml.com fallback)
  render.js           diagrams for every model and mapping, cached
  mappings.js         ConceptMaps: read
  csv-mappings.js     mapping CSVs -> ConceptMaps, checks
  compare.js          mappings vs models, both sides
  progress.js         progress from git history
  compositions.js     roles of the models: focus, section, supporting, component; tags
  report.js           Markdown report
  site.js             site build, local server
public/               the site (CareSets stylesheet + ehds.css, app.js)
scripts/fetch-plantuml.js
```

## Tests

```sh
npm test
```
