import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  HardDrive,
  ImageDown,
  CodeXml,
  LayoutGrid,
  PackagePlus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  createCatalog,
  isFunction,
  parseFunction,
  maxPackage,
  parsePackage,
  validateTool,
  type CatalogSearch,
  type Listing,
  type Tool,
} from "@couldya/sdk";
import { Badge, Examples, FileZone, message, PackageLink } from "./ui";
import { FunctionRunner, FunctionActions } from "./FunctionRunner";
import starterFunction from "../../../registry/examples/label-planner.couldya.json";
import { Runner } from "./Runner";
import { ImageStudio } from "./ImageStudio";
import { Guide, Checks } from "./Guide";
import { Scorecard } from "./Scorecard";
import { CatalogFilters } from "./CatalogFilters";
import logo from "../assets/icon.svg";
import tasks from "@couldya/registry/tasks";
import { TaskGuide } from "./TaskGuide";
import registry from "@couldya/registry";
import text from "@couldya/registry/starter";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/space-grotesk";
import "./style.css";

const store = createCatalog(registry, { storage: () => localStorage });
const examples = [store.get("image-converter"), validateTool(text)];
const repo = "https://github.com/alijasin/couldya";
const root = document.getElementById("root")!;
const landing = root.dataset.sharedId;
const home = new URL(landing ? "../../" : "./", location.href);

const shortcuts = [
  ["compare-lists", "Compare lists"],
  ["volunteer-groups", "Split into teams"],
  ["json-minifier", "Minify JSON"],
  ["word-counter", "Count words"],
] as const;

function toolLink(id: string) {
  const hash = "#/catalog/" + id;
  return {
    href:
      import.meta.env.PROD && store.isShared(id)
        ? new URL("tools/" + id + "/", home).href
        : hash,
    onClick(event: React.MouseEvent<HTMLAnchorElement>) {
      // Stay offline on ordinary taps. Preserve the public URL for copying.
      if (
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      event.preventDefault();
      location.hash = hash;
    },
  };
}

function currentTask() {
  if (location.hash.startsWith("#/")) return;
  return tasks.find(
    (t) => new URL(t.path, home).pathname === location.pathname,
  );
}

function route() {
  const task = currentTask();
  if (task) return task.route;
  if (location.hash.startsWith("#/")) return location.hash;
  return landing && location.pathname !== home.pathname
    ? "#/catalog/" + landing
    : "#/";
}

function App() {
  const [{ page, visit }, setPage] = useState(() => ({
    page: route(),
    visit: 0,
  }));
  const lastUrl = useRef(location.href);
  const syncRecipe = useCallback((hash: string, push: boolean) => {
    const url = new URL(hash, home);
    if (location.href === url.href) return;
    if (push) history.pushState(null, "", url);
    else history.replaceState(null, "", url);
    lastUrl.current = location.href;
  }, []);
  const [remix, setRemix] = useState<Listing>();
  const [edited, setDraft] = useState<Tool>();
  const incoming = useMemo(() => {
    if (!page.startsWith("#/function")) return;
    try {
      return { tool: parseFunction(page) };
    } catch {
      return { error: "Invalid or unsupported function link." };
    }
  }, [page]);
  const draft = edited ?? incoming?.tool;
  const [error, setError] = useState("");
  const [local, setLocal] = useState<Tool[]>([]);
  const [filters, setFilters] = useState<CatalogSearch>({});

  const [homeQuery, setHomeQuery] = useState("");

  function refresh() {
    try {
      setLocal(store.listLocal());
    } catch {
      setError("Browser storage is disabled. Preview still works.");
    }
  }
  useEffect(() => {
    refresh();
    const change = () => {
      if (lastUrl.current === location.href) return;
      // Leave a permanent page via the usual hash routes without a reload.
      if (location.hash.startsWith("#/") && location.pathname !== home.pathname)
        history.replaceState(null, "", new URL(location.hash, home));
      lastUrl.current = location.href;
      const next = route();
      setPage(({ visit }) => ({ page: next, visit: visit + 1 }));
      setDraft(undefined);
      setError("");
      window.scrollTo(0, 0);
    };
    // History traversal between different paths may skip hashchange.
    window.addEventListener("popstate", change);
    window.addEventListener("hashchange", change);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("popstate", change);
      window.removeEventListener("hashchange", change);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  const all = useMemo(() => store.list(local), [local]);
  const catalog = page.startsWith("#/catalog");
  const image = page === "#/image" || page.startsWith("#/image/");
  const current = all.find((t) => page === "#/catalog/" + t.id);
  const publisher = page === "#/publisher";
  const start = !catalog && !image && !publisher && !draft;
  const activeFilters = start ? { query: homeQuery } : filters;
  const search =
    (start || (catalog && !current)) &&
    (activeFilters.query?.trim() || activeFilters.input)
      ? store.searchTasks(activeFilters, local)
      : undefined;
  const results = search?.matches ?? all;
  const searching = start && !!search;
  const tool = catalog ? current : draft;
  const custom = tool && isFunction(tool);
  const previous = draft && all.find((t) => t.id === draft.id);
  const identical =
    previous && JSON.stringify(previous) === JSON.stringify(draft);
  const locked = previous && store.isShared(previous.id);
  function preview(t: Tool, parent?: Listing) {
    setRemix(parent);
    if (catalog || incoming) {
      history.pushState(null, "", new URL("#/", home));
      lastUrl.current = location.href;
      setPage({ page: "#/", visit: visit + 1 });
    }
    setError("");
    setDraft(t);
    window.scrollTo(0, 0);
  }
  async function upload(f: File) {
    try {
      if (f.size > maxPackage)
        throw Error("Packages must be 16 KB or smaller.");
      preview(parsePackage(await f.text()));
    } catch (e) {
      setError(message(e));
    }
  }
  function publish() {
    if (!draft) return;
    try {
      if (!identical) store.publishLocal(draft, previous);
      refresh();
      location.hash = "/catalog/" + draft.id;
    } catch (e) {
      setError(message(e));
    }
  }
  const isShared = current && store.isShared(current.id);
  const listing = isShared
    ? registry.listings.find((l) => l.id === current.id)
    : undefined;
  const task = currentTask();
  const title = image
    ? "Image recipe"
    : tool
      ? current
        ? "Run utility"
        : "Review package"
      : catalog
        ? "Catalog"
        : publisher
          ? "Publish a utility"
          : "What do you want to do?";
  useEffect(() => {
    document.title =
      (task?.title ??
        (custom && !listing ? "Local function" : (tool?.name ?? title))) +
      " · OnlyFuncs";
  }, [title, tool, custom, listing, task]);
  const header = (
    <header>
      <div className="wrap">
        <a
          href="#/"
          className="brand"
          onClick={() => {
            setHomeQuery("");
            setDraft(undefined);
            setError("");
          }}
        >
          <img src={logo} alt="" />
          OnlyFuncs
        </a>
        <nav>
          <a
            href="#/publisher"
            aria-current={publisher ? "page" : undefined}
            onClick={() => {
              setDraft(undefined);
              setError("");
            }}
          >
            <PackagePlus />
            Publisher
          </a>
          <a href="#/catalog" aria-current={catalog ? "page" : undefined}>
            <LayoutGrid />
            Catalog <span>{all.length}</span>
          </a>
        </nav>
        <a className="github" href={repo} target="_blank" rel="noreferrer">
          GitHub <ArrowUpRight size={17} />
        </a>
      </div>
    </header>
  );
  const footer = (
    <footer className="wrap">
      <span>
        <HardDrive size={16} />
        Browser storage · {local.length} local{" "}
        {local.length === 1 ? "utility" : "utilities"}
      </span>
      <a href={repo + "/blob/master/LICENSE"} target="_blank" rel="noreferrer">
        MIT License <ArrowUpRight size={15} />
      </a>
    </footer>
  );
  const converter =
    current && isShared && current.id === "image-converter"
      ? { tool: current, catalog: store }
      : undefined;
  if (image || converter)
    return (
      <>
        {header}
        <ImageStudio
          key={visit}
          page={page}
          task={task}
          converter={converter}
          home={home}
          syncRecipe={syncRecipe}
        />
        {footer}
      </>
    );
  return (
    <>
      {header}
      <main className="wrap">
        {tool && (
          <button
            className="back"
            onClick={() => {
              setError("");
              setDraft(undefined);
              if (current) location.hash = "/catalog";
              else if (incoming) location.hash = "/";
            }}
          >
            <ArrowLeft size={16} />
            {current ? "Back to catalog" : "Choose another package"}
          </button>
        )}
        <div
          className={
            start
              ? "head task-head"
              : catalog && !current
                ? "head catalog-head"
                : "head"
          }
        >
          <div>
            <h1>{task?.title ?? (current || custom ? tool?.name : title)}</h1>
            <p>
              {current || custom
                ? (task?.summary ?? tool?.description)
                : draft
                  ? "Try the utility before adding it to your browser."
                  : catalog
                    ? "Utilities available here, ready to run on your device."
                    : publisher
                      ? "Preview a package and add it to your local catalog."
                      : "Find a tool and run it here. Your files stay on this device."}
            </p>
          </div>
          {custom ? (
            <div className="function-links">
              {tool.recipe.fields.some((f) => f.type === "choice") && (
                <button
                  className="button"
                  onClick={() => {
                    const editor =
                      document.querySelector<HTMLDetailsElement>(
                        "#choice-editor",
                      )!;
                    editor.open = true;
                    editor.querySelector("summary")?.focus();
                  }}
                >
                  Edit choices
                </button>
              )}
              <button
                className="button"
                onClick={() => {
                  const editor =
                    document.querySelector<HTMLDetailsElement>(
                      "#function-source",
                    )!;
                  editor.open = true;
                  document.getElementById("function-json")?.focus();
                }}
              >
                Edit package
              </button>
              <button
                className="button"
                onClick={() =>
                  document.getElementById("share-function")?.focus()
                }
              >
                Share
              </button>
            </div>
          ) : current ? (
            <Scorecard catalog={store} tool={current} />
          ) : catalog ? (
            <a className="button" href="#/publisher">
              <PackagePlus size={18} />
              Add package
            </a>
          ) : publisher ? (
            <Guide examples={examples} />
          ) : null}
        </div>
        {(error || incoming?.error) && (
          <p role="alert">{error || incoming?.error}</p>
        )}

        {tool ? (
          <div className="grid">
            <section className="panel">
              {!current && !custom && (
                <div className="intro">
                  <Badge tool={tool} />
                  <div>
                    <h2>{tool.name}</h2>
                    <p>{tool.description}</p>
                  </div>
                </div>
              )}
              {isFunction(tool) ? (
                <FunctionRunner
                  key={visit + JSON.stringify(tool)}
                  tool={tool}
                  listing={listing}
                />
              ) : (
                <Runner
                  key={JSON.stringify(tool)}
                  tool={tool}
                  shared={!!isShared}
                />
              )}
            </section>
            <aside>
              {task && <TaskGuide task={task} home={home} />}
              <section className="panel details">
                <Checks tool={tool} />
                {tool.recipe.kind === "image" && (
                  <a href="#/image" className="button">
                    <ImageDown size={18} /> Create a size recipe
                  </a>
                )}
                {(!current || custom) && (
                  <Scorecard
                    catalog={store}
                    tool={tool}
                    unlisted={custom && !isShared}
                  />
                )}
                <hr />
                {current ? (
                  <>
                    <h3>{isShared ? "Shared catalog" : "Published locally"}</h3>
                    <small>
                      {isShared
                        ? "Bundled with OnlyFuncs."
                        : "Available only in this browser. Back up your package before clearing site data."}
                    </small>
                  </>
                ) : (
                  <>
                    <small>
                      {identical
                        ? "Already in your catalog."
                        : locked
                          ? "This shared ID is reserved. Change your package ID."
                          : previous
                            ? "This will replace " +
                              previous.name +
                              " v" +
                              previous.version +
                              " in this browser."
                            : "Only this browser will see your utility."}
                    </small>
                    <button
                      className="button primary"
                      disabled={locked && !identical}
                      onClick={publish}
                    >
                      {identical
                        ? "Open in catalog"
                        : locked
                          ? "Reserved ID"
                          : previous
                            ? "Replace local utility"
                            : "Publish locally"}
                      <ArrowRight size={17} />
                    </button>
                  </>
                )}
                <PackageLink tool={tool} />
                {isFunction(tool) && (
                  <FunctionActions
                    key={visit + JSON.stringify(tool)}
                    tool={tool}
                    home={home}
                    listing={listing}
                    parent={edited ? remix : undefined}
                    edit={(next) =>
                      preview(next, listing ?? (edited ? remix : undefined))
                    }
                  />
                )}
                {current && !isShared && (
                  <button
                    className="back danger"
                    onClick={() => {
                      if (
                        confirm("Remove " + tool.name + " from this browser?")
                      ) {
                        try {
                          store.removeLocal(tool);
                          refresh();
                          location.hash = "/catalog";
                        } catch (e) {
                          setError(message(e));
                        }
                      }
                    }}
                  >
                    <Trash2 size={16} />
                    Remove utility
                  </button>
                )}
              </section>
            </aside>
          </div>
        ) : (
          <>
            {(catalog || start) && (
              <section className={start ? "listing task-finder" : "listing"}>
                {catalog && page !== "#/catalog" && (
                  <p role="alert">
                    This utility isn’t available in this browser.
                  </p>
                )}
                {all.length > 0 && (
                  <CatalogFilters
                    compact={start}
                    openOnlyMatch={
                      searching && results.length === 1
                        ? () => {
                            location.hash = "/catalog/" + results[0].id;
                          }
                        : undefined
                    }
                    filters={activeFilters}
                    onChange={
                      start
                        ? (next) => setHomeQuery(next.query ?? "")
                        : setFilters
                    }
                    count={results.length}
                  />
                )}
                {start && !searching && (
                  <div className="task-examples">
                    {shortcuts.map(([id, label]) => (
                      <a key={id} {...toolLink(id)}>
                        {label}
                      </a>
                    ))}
                  </div>
                )}
                {search?.matchedBy === "task" && (
                  <p role="note">
                    Matched {search.terms.join(" · ")}
                    {search.dimensions &&
                      `. Set ${search.dimensions.width} × ${search.dimensions.height} px after opening the tool.`}
                  </p>
                )}
                {(catalog || search) &&
                  results.map((t) => (
                    <a className="panel item" key={t.id} {...toolLink(t.id)}>
                      <Badge tool={t} />
                      <div>
                        <h2>{t.name}</h2>
                        <p>{t.description}</p>
                        <small>
                          {store.isShared(t.id) ? "Shared" : "Local"} · v
                          {t.version}
                        </small>
                      </div>
                      <ArrowRight />
                    </a>
                  ))}
                {catalog && !all.length && (
                  <div className="panel empty">
                    <LayoutGrid size={32} />
                    <h2>Your catalog is empty</h2>
                    <p>Start with a sample package or bring your own.</p>
                    <a className="button primary" href="#/publisher">
                      Open publisher
                      <ArrowRight size={16} />
                    </a>
                  </div>
                )}
              </section>
            )}
            {!catalog && !searching && (
              <>
                {" "}
                <div className="quick-start">
                  {!publisher && (
                    <a className="create-image" href="#/image">
                      <span className="badge photo">
                        <ImageDown />
                      </span>
                      <div>
                        <h2>Resize or compress a photo</h2>
                        <p>
                          Set the dimensions, format and file size. Share the
                          settings without the photo.
                        </p>
                      </div>
                      <ArrowRight />
                    </a>
                  )}
                  <button
                    className="create-image create-function"
                    onClick={() => preview(validateTool(starterFunction))}
                  >
                    <span className="badge script">
                      <CodeXml />
                    </span>
                    <span>
                      <strong>Build a function</strong>
                      <span>
                        Adapt a label sheet planner or paste a function from
                        your agent.
                      </span>
                    </span>
                    <ArrowRight />
                  </button>
                </div>
                {start && (
                  <section className="task-links">
                    <h2>Ready to share</h2>
                    <div>
                      {tasks.map((t) => (
                        <a
                          key={t.slug}
                          href={new URL(t.path, home).href}
                          onClick={(e) => {
                            if (!import.meta.env.PROD) {
                              e.preventDefault();
                              location.hash = t.route;
                              return;
                            }
                            if (
                              e.button ||
                              e.metaKey ||
                              e.ctrlKey ||
                              e.shiftKey ||
                              e.altKey
                            )
                              return;
                            e.preventDefault();
                            history.pushState(null, "", new URL(t.path, home));
                            lastUrl.current = location.href;
                            setPage({ page: t.route, visit: visit + 1 });
                            window.scrollTo(0, 0);
                          }}
                        >
                          {t.title}
                          <ArrowRight size={17} />
                        </a>
                      ))}
                    </div>
                  </section>
                )}
                {start && (
                  <div className="import-head">
                    <h2>Import a package</h2>
                    <Guide examples={examples} />
                  </div>
                )}
                <div className="grid">
                  <FileZone
                    large
                    title="Drop a package here"
                    accept=".json,application/json"
                    onPick={upload}
                  >
                    <code>.couldya.json</code> · Up to 16 KB
                  </FileZone>
                  <aside>
                    <section className="panel">
                      <h2>Starter packages</h2>
                      <p>Preview or download a template.</p>
                      <Examples
                        tools={examples}
                        open={(t) => {
                          if (t.id === "image-converter")
                            location.hash = "/catalog/image-converter";
                          else preview(t);
                        }}
                      />
                    </section>
                    <section className="privacy">
                      <ShieldCheck size={24} />
                      <div>
                        <h3>Local by design</h3>
                        <p>
                          Your files stay on this device. Packages run in your
                          browser without network access.
                        </p>
                      </div>
                    </section>
                  </aside>
                </div>
              </>
            )}
          </>
        )}
      </main>
      {footer}
    </>
  );
}
createRoot(root).render(<App />);
