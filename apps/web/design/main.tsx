import { useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { IconCheck, IconSearch } from "@/components/ui/icons";
import RatingStars from "@/components/reviews/rating-stars";
import logo from "../public/logo.svg";
import "../app/globals.css";
import "./studio.css";

import { groups, pages, pathFor } from "./routes";

const currentPage = window.location.pathname.replace(/^\/|\/$/g, "");
const pageIndex = pages.findIndex(([id]) => id === currentPage);
const pageTitle = pages[pageIndex]?.[1] ?? "Page not found";

const tokenGroups = [
  { title: "Surfaces", tokens: [
    ["Canvas", "--kocteau-canvas"], ["Shell", "--kocteau-shell"], ["Surface", "--kocteau-surface"],
    ["Raised", "--kocteau-surface-raised"], ["Control", "--kocteau-surface-control"], ["Hover", "--kocteau-surface-control-hover"],
  ] },
  { title: "Foreground & border", tokens: [
    ["Foreground", "--foreground"], ["Muted", "--muted-foreground"], ["Border", "--border"],
  ] },
] as const;

function Section({ title, children, description }: {title: string; description?: string; children: ReactNode}) {
  return <section className="catalog-section">
    <h2>{title}</h2>{description && <p className="section-description">{description}</p>}{children}
  </section>;
}

function Example({ children, code }: {children: ReactNode; code: string}) {
  const [isOpen, setIsOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus("Copied");
    } catch {
      setIsOpen(true);
      setCopyStatus("Select the code to copy it.");
    }
  }
  return <div className="example">
    <div className="example-preview">{children}</div>
    <div className="example-code">
      <div className="code-toolbar">
        <button type="button" className="code-toggle" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}><span className="chevron" aria-hidden="true" />{isOpen ? "Hide code" : "Show code"}</button>
        <span role="status">{copyStatus}</span>
        <button className="code-copy" type="button" onClick={copy} aria-label="Copy code">Copy</button>
      </div>
      {isOpen && <pre tabIndex={0} aria-label="Code example"><code>{code.split("\n").map((line, index) => <span className="code-line" key={index}><span aria-hidden="true" className="line-number">{index + 1}</span>{line || " "}</span>)}</code></pre>}
    </div>
  </div>;
}

function InputExample() {
  return <div className="field-demo">
    <Label htmlFor="catalog-search">Search music</Label>
    <div className="relative">
      <IconSearch aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input id="catalog-search" className="h-11 pl-9 pr-3 text-base" placeholder="Track, artist or album…" />
    </div>
  </div>;
}

function InvalidInputExample() {
  return <div className="field-demo">
    <Label htmlFor="catalog-invalid">Track name</Label>
    <Input id="catalog-invalid" className="h-11 px-3 text-base" aria-invalid="true" aria-describedby="catalog-error" placeholder="Track name" />
    <p id="catalog-error" className="text-xs text-destructive">Enter a track name.</p>
  </div>;
}

function DialogExample() {
  return <Dialog><DialogTrigger asChild><Button className="min-h-10 px-4">Open dialog</Button></DialogTrigger>
    <DialogContent className="max-w-[min(23rem,calc(100%-2rem))] p-5">
      <DialogHeader><DialogTitle>Leave this draft?</DialogTitle><DialogDescription>This is an isolated example. Nothing will be deleted.</DialogDescription></DialogHeader>
      <div className="flex justify-end"><DialogClose asChild><Button className="min-h-10 px-4">Keep editing</Button></DialogClose></div>
    </DialogContent></Dialog>;
}

function RatingExample() {
  const [rating, setRating] = useState<number | null>(3.5);
  return <div className="flex flex-wrap items-center justify-center gap-4"><RatingStars value={rating} onChange={setRating} /><output aria-live="polite" className="min-w-10 text-center text-sm tabular-nums text-muted-foreground">{rating?.toFixed(1)}</output></div>;
}

function Navigation() {
  const link = ([id, label]: readonly [string, string]) => <a className="nav-link" aria-current={id === currentPage ? "page" : undefined} key={id} href={pathFor(id)}>{label}</a>;
  return <nav aria-label="Design system sections">{link(pages[0])}{groups.map(group => <div key={group.title} className="nav-group"><p>{group.title}</p>{group.items.map(link)}</div>)}</nav>;
}

function PageNavigation() {
  const previous = pages[pageIndex - 1], next = pages[pageIndex + 1];
  return <nav className="page-navigation" aria-label="Page navigation">
    {previous && <a href={pathFor(previous[0])}><span>Previous</span>{previous[1]}</a>}
    {next && <a className="page-next" href={pathFor(next[0])}><span>Next</span>{next[1]} <span aria-hidden="true">→</span></a>}
  </nav>;
}

function Introduction() {
  return <>
    <div className="intro">
      <h1>Kocteau<br />Design system</h1>
      <p>A quiet interface for listening, discovering and writing about music.</p>
    </div>
    <div className="specimens">
      <div className="specimen specimen-type"><span className="specimen-label">Typography</span><p className="font-heading">Music for the quiet hours.</p><a href="/typography/">Explore typography <span aria-hidden="true">→</span></a></div>
      <div className="specimen"><span className="specimen-label">Surfaces</span><div className="mini-swatches">{tokenGroups[0].tokens.slice(0, 4).map(([label, token]) => <div title={label} key={token} style={{background: `var(${token})`}} />)}</div><a href="/colors/">Explore colors <span aria-hidden="true">→</span></a></div>
      <div className="specimen"><span className="specimen-label">Rating</span><RatingExample /><a href="/rating/">Explore rating <span aria-hidden="true">→</span></a></div>
      <div className="specimen"><span className="specimen-label">Controls</span><div className="flex flex-wrap items-center gap-2"><Button className="min-h-10 px-4">Write a review</Button><Button variant="secondary" className="min-h-10 px-4">Save</Button></div><a href="/button/">Explore button <span aria-hidden="true">→</span></a></div>
    </div>
  </>;
}

function TabsExample({variant}: {variant: "default" | "line"}) {
  return <Tabs defaultValue="latest" className="w-full max-w-xs"><TabsList variant={variant}><TabsTrigger value="latest">Latest</TabsTrigger><TabsTrigger value="following">Following</TabsTrigger></TabsList><TabsContent value="latest" className="pt-3">Latest reviews</TabsContent><TabsContent value="following" className="pt-3">Following reviews</TabsContent></Tabs>;
}

function Documentation() {
  const sources: Record<string, string> = {
    button: "components/ui/button.tsx", input: "components/ui/input.tsx", tabs: "components/ui/tabs.tsx",
    dialog: "components/ui/dialog.tsx", skeleton: "components/ui/skeleton.tsx", rating: "components/reviews/rating-stars.tsx",
    colors: "app/globals.css", typography: "app/globals.css", geometry: "app/globals.css",
  };
  const source = sources[currentPage];
  if (!currentPage) return <Introduction />;
  return <>
    <div className="page-heading"><h1>{pageTitle}</h1>{source && <a href={`https://github.com/francozeta/kocteau/blob/main/apps/web/${source}`}>Source ↗</a>}</div>
    {currentPage === "colors" && tokenGroups.map(group => <Section key={group.title} title={group.title}><div className="swatches">{group.tokens.map(([label, token]) => <div key={token} className="swatch"><div style={{background: `var(${token})`}}/><span>{label}</span><code>{token}</code></div>)}</div></Section>)}
    {currentPage === "typography" && <>
      <Section title="Heading"><div className="type-board"><p className="font-heading text-4xl tracking-tight">Music for the quiet hours.</p><code>Geist Pixel Square</code></div></Section>
      <Section title="Body"><div className="type-board"><p className="max-w-xl text-base leading-relaxed">Find something worth listening to, then leave a thought for someone who hasn’t heard it yet.</p><code>Geist Sans</code></div></Section>
      <Section title="Numerals"><div className="type-board"><p className="text-2xl tabular-nums">3.5 / 5.0</p><code>tabular-nums</code></div></Section>
    </>}
    {currentPage === "geometry" && <>
      <Section title="Radius"><div className="geometry-board"><div className="geometry-card"><span>Card</span><code>--kocteau-radius-card</code><div className="geometry-control">Control</div></div><div className="geometry-caption"><code>--kocteau-radius-control</code></div></div></Section>
      <Section title="Press feedback" description="Short, reversible motion. The action must not wait for an animation."><Example code={'<Button className="min-h-10 px-4">Press and hold</Button>'}><Button className="min-h-10 px-4">Press and hold</Button></Example></Section>
    </>}
    {currentPage === "button" && <>
      <Section title="Variants" description="One primary action per surface."><Example code={'<Button>Publish</Button>\n<Button variant="secondary">Save draft</Button>\n<Button variant="outline">Share</Button>\n<Button variant="ghost">Cancel</Button>\n<Button variant="destructive">Delete</Button>'}><div className="example-row"><Button>Publish</Button><Button variant="secondary">Save draft</Button><Button variant="outline">Share</Button><Button variant="ghost">Cancel</Button><Button variant="destructive">Delete</Button></div></Example></Section>
      <Section title="Sizes" description="Compact controls on desktop; a larger hit area on touch surfaces."><Example code={'<Button size="xs">20 px</Button>\n<Button size="sm">24 px</Button>\n<Button>28 px</Button>\n<Button size="lg">32 px</Button>\n<Button className="min-h-10 px-4">40 px</Button>'}><div className="example-row"><Button size="xs">20 px</Button><Button size="sm">24 px</Button><Button>28 px</Button><Button size="lg">32 px</Button><Button className="min-h-10 px-4">40 px</Button></div></Example></Section>
      <Section title="With icon"><Example code={'<Button><IconSearch data-icon="inline-start" />Search</Button>\n<Button variant="ghost" size="icon" aria-label="Search">\n  <IconSearch />\n</Button>'}><div className="example-row"><Button><IconSearch data-icon="inline-start" />Search</Button><Button variant="ghost" size="icon" aria-label="Search"><IconSearch /></Button></div></Example></Section>
      <Section title="States"><Example code={'<Button>Publish</Button>\n<Button disabled>Publishing…</Button>\n<Button variant="secondary" disabled>Unavailable</Button>\n<Button variant="secondary"><IconCheck />Saved</Button>'}><div className="example-row"><Button>Publish</Button><Button disabled>Publishing…</Button><Button variant="secondary" disabled>Unavailable</Button><Button variant="secondary"><IconCheck />Saved</Button></div></Example></Section>
    </>}
    {currentPage === "input" && <>
      <Section title="Default"><Example code={'<Label htmlFor="review-title">Title</Label>\n<Input id="review-title" placeholder="Untitled review" />'}><div className="field-demo"><Label htmlFor="review-title">Title</Label><Input id="review-title" placeholder="Untitled review" /></div></Example></Section>
      <Section title="With icon" description="Keep the label and the touch-sized target."><Example code={'<Label htmlFor="catalog-search">Search music</Label>\n<div className="relative">\n  <IconSearch aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />\n  <Input id="catalog-search" className="h-11 pl-9 pr-3 text-base" placeholder="Track, artist or album…" />\n</div>'}><InputExample /></Example></Section>
      <Section title="Invalid" description="Show the correction next to the field."><Example code={'<Label htmlFor="catalog-invalid">Track name</Label>\n<Input id="catalog-invalid" className="h-11 px-3 text-base" aria-invalid="true" aria-describedby="catalog-error" placeholder="Track name" />\n<p id="catalog-error" className="text-xs text-destructive">Enter a track name.</p>'}><InvalidInputExample /></Example></Section>
    </>}
    {currentPage === "tabs" && (["default", "line"] as const).map(variant => <Section key={variant} title={variant === "default" ? "Default" : "Underline"}><Example code={`<Tabs defaultValue="latest" className="w-full max-w-xs">\n  <TabsList variant="${variant}">\n    <TabsTrigger value="latest">Latest</TabsTrigger>\n    <TabsTrigger value="following">Following</TabsTrigger>\n  </TabsList>\n  <TabsContent value="latest" className="pt-3">Latest reviews</TabsContent>\n  <TabsContent value="following" className="pt-3">Following reviews</TabsContent>\n</Tabs>`}><TabsExample variant={variant} /></Example></Section>)}
    {currentPage === "dialog" && <Section title="Dismissal" description="Keep the context and restore focus after closing. Try Escape."><Example code={'<Dialog>\n  <DialogTrigger asChild><Button className="min-h-10 px-4">Open dialog</Button></DialogTrigger>\n  <DialogContent className="max-w-[min(23rem,calc(100%-2rem))] p-5">\n    <DialogHeader>\n      <DialogTitle>Leave this draft?</DialogTitle>\n      <DialogDescription>This is an isolated example. Nothing will be deleted.</DialogDescription>\n    </DialogHeader>\n    <div className="flex justify-end">\n      <DialogClose asChild><Button className="min-h-10 px-4">Keep editing</Button></DialogClose>\n    </div>\n  </DialogContent>\n</Dialog>'}><DialogExample /></Example></Section>}
    {currentPage === "skeleton" && <Section title="Structural loading" description="Preserve the geometry of the result. Page-level placeholders stay stationary."><Example code={'<div className="flex w-full max-w-sm items-start gap-4">\n  <Skeleton className="size-20 shrink-0 animate-none" />\n  <div className="flex min-w-0 flex-1 flex-col gap-3 pt-1">\n    <Skeleton className="h-3 w-40 max-w-full animate-none" />\n    <Skeleton className="h-3 w-full animate-none" />\n    <Skeleton className="h-3 w-2/3 animate-none" />\n  </div>\n</div>'}><div aria-label="Structural loading example" className="flex w-full max-w-sm items-start gap-4"><Skeleton className="size-20 shrink-0 animate-none"/><div className="flex min-w-0 flex-1 flex-col gap-3 pt-1"><Skeleton className="h-3 w-40 max-w-full animate-none"/><Skeleton className="h-3 w-full animate-none"/><Skeleton className="h-3 w-2/3 animate-none"/></div></div></Example></Section>}
    {currentPage === "rating" && <Section title="Half steps" description="Use arrow keys for half steps and Home or End for the limits."><Example code={'const [rating, setRating] = useState<number | null>(3.5);\n\n<RatingStars value={rating} onChange={setRating} />'}><RatingExample /></Example></Section>}
    {pageIndex < 0 && <p><a href={pathFor("")}>Return to the catalog</a></p>}
  </>;
}

function Catalog() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  function setTheme(next: boolean) {
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("kocteau-design-theme", next ? "dark" : "light"); } catch { /* Theme still applies to this page. */ }
    setDark(next);
  }
  return <div className="design-shell">
    <a href="#content" className="skip-link">Skip to content</a>
    <header className="design-header">
      <a href={pathFor("")} className="design-brand"><span className="design-logo" aria-hidden="true" style={{ maskImage: `url("${logo}")` }} /><span>Kocteau</span><span className="brand-separator">/</span><span className="brand-label">Design</span></a>
      <div className="header-actions"><a className="product-link" href="https://kocteau.com">Open Kocteau ↗</a><div className="theme-switch" aria-label="Theme"><button type="button" className="theme-button" aria-pressed={dark} onClick={() => setTheme(true)}>Dark</button><button type="button" className="theme-button" aria-pressed={!dark} onClick={() => setTheme(false)}>Light</button></div></div>
    </header>
    <div className="design-layout"><aside className="desktop-nav"><Navigation /></aside>
      <main id="content" className="design-main" tabIndex={-1}>
        <details className="mobile-nav"><summary>Contents <span>{pageTitle}</span></summary><Navigation /></details>
        <Documentation />
        <PageNavigation />
        <footer className="design-footer"><span>Kocteau Design System</span><a href="https://github.com/francozeta/kocteau/blob/main/DESIGN.md">Design contract ↗</a></footer>
      </main>
    </div>
  </div>;
}

createRoot(document.getElementById("root")!).render(<Catalog />);
