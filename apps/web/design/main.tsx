import { useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { IconSearch } from "@/components/ui/icons";
import RatingStars from "@/components/reviews/rating-stars";
import logo from "../public/logo.svg";
import "../app/globals.css";
import "./studio.css";

const groups = [
  { title: "Foundations", items: [["colors", "Colors"], ["typography", "Typography"], ["geometry", "Geometry & motion"]] },
  { title: "Primitives", items: [["buttons", "Button"], ["inputs", "Input"], ["tabs", "Tabs"], ["dialog", "Dialog"], ["loading", "Skeleton"]] },
  { title: "Patterns", items: [["rating", "Rating"]] },
] as const;

const tokens = [
  ["Canvas", "--kocteau-canvas"], ["Shell", "--kocteau-shell"], ["Surface", "--kocteau-surface"],
  ["Raised", "--kocteau-surface-raised"], ["Control", "--kocteau-surface-control"], ["Hover", "--kocteau-surface-control-hover"],
  ["Foreground", "--foreground"], ["Muted", "--muted-foreground"], ["Border", "--border"],
] as const;

function Section({ id, title, children, description }: {id: string; title: string; description: string; children: ReactNode}) {
  return <section id={id} className="catalog-section" aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`}>{title}</h2><p className="section-description">{description}</p>{children}
  </section>;
}

function Example({ children, code, source }: {children: ReactNode; code: string; source: string}) {
  const [copyStatus, setCopyStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus("Copied");
    } catch {
      setCopyStatus("Select the code to copy it.");
    }
  }
  return <div className="example">
    <div className="example-preview">{children}</div>
    <details className="example-code"><summary>Show code</summary><div className="code-toolbar"><a href={`https://github.com/francozeta/kocteau/blob/main/apps/web/${source}`}>View source ↗</a><span role="status">{copyStatus}</span><button className="code-copy" type="button" onClick={copy}>Copy</button></div><pre tabIndex={0} aria-label="Code example"><code>{code}</code></pre></details>
  </div>;
}

function InputExample() {
  const [query, setQuery] = useState("");
  return <div className="field-demo">
    <Label htmlFor="catalog-search">Search music</Label>
    <div className="relative">
      <IconSearch aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input id="catalog-search" className="h-11 pl-9 pr-3 text-base" placeholder="Track, artist or album…" value={query} onChange={e => setQuery(e.target.value)} />
    </div>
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
  return <nav aria-label="Design system sections"><a className="nav-link" href="#intro">Introduction</a>{groups.map(group => <div key={group.title} className="nav-group"><p>{group.title}</p>{group.items.map(([id, label]) => <a className="nav-link" key={id} href={`#${id}`}>{label}</a>)}</div>)}</nav>;
}

function Catalog() {
  const [dark, setDark] = useState(true);
  function setTheme(next: boolean) {
    document.documentElement.classList.toggle("dark", next);
    setDark(next);
  }
  return <div className="design-shell">
    <a href="#intro" className="skip-link">Skip to content</a>
    <header className="design-header">
      <div className="design-brand"><span className="design-logo" aria-hidden="true" style={{ maskImage: `url("${logo}")` }} /><span>Kocteau</span><span className="brand-separator">/</span><span className="brand-label">Design</span></div>
      <div className="flex items-center gap-2"><button type="button" className="theme-button" aria-pressed={dark} onClick={() => setTheme(true)}>Dark</button><button type="button" className="theme-button" aria-pressed={!dark} onClick={() => setTheme(false)}>Light</button></div>
    </header>
    <div className="design-layout"><aside className="desktop-nav"><Navigation /></aside>
      <main id="intro" className="design-main" tabIndex={-1}>
        <details className="mobile-nav"><summary>Contents</summary><Navigation /></details>
        <div className="intro"><p className="intro-kicker">KOCTEAU / 01</p><h1>Design system</h1><p>A quiet interface for music. Foundations, primitives, and patterns from the product itself.</p><div className="intro-meta"><span>01 / Working catalog</span><a href="https://kocteau.com">Open Kocteau ↗</a></div></div>
        <Section id="colors" title="Colors" description="Neutral surfaces, quiet contrast. Artwork carries the color.">
          <div className="swatches">{tokens.map(([label, token]) => <div key={token} className="swatch"><div style={{background: `var(${token})`}}/><span>{label}</span><code>{token}</code></div>)}</div>
        </Section>
        <Section id="typography" title="Typography" description="Editorial hierarchy instead of ornamental copy. Geist Sans and Geist Pixel Square come from the existing font assets.">
          <div className="type-board"><div><span>Heading</span><p className="font-heading text-4xl tracking-tight">Music for the quiet hours.</p></div><div><span>Body</span><p className="max-w-xl text-base leading-relaxed">Find something worth listening to, then leave a thought for someone who hasn’t heard it yet.</p></div><div><span>Numeric</span><p className="text-2xl tabular-nums">3.5 / 5.0</p></div></div>
        </Section>
        <Section id="geometry" title="Geometry & motion" description="Use the product’s shared geometry and motion tokens rather than one-off values.">
          <div className="geometry-board"><div className="geometry-card"><span>Card</span><code>--kocteau-radius-card</code><div className="geometry-control">Control</div></div><div className="geometry-caption"><code>--kocteau-radius-control</code><p>Interaction: 150–240 ms. Use motion to communicate state, never to delay an action.</p></div></div>
        </Section>
        <Section id="buttons" title="Button" description="One primary action per surface. Compact variants belong to dense desktop controls; touch actions need a larger target.">
          <Example source="components/ui/button.tsx" code={'<Button className="min-h-10 px-4">Publish</Button>\n<Button variant="secondary" className="min-h-10 px-4">Save draft</Button>\n<Button variant="ghost" className="min-h-10 px-4">Cancel</Button>\n<Button disabled className="min-h-10 px-4">Unavailable</Button>'}>
            <div className="flex flex-wrap items-center justify-center gap-3"><Button className="min-h-10 px-4">Publish</Button><Button variant="secondary" className="min-h-10 px-4">Save draft</Button><Button variant="ghost" className="min-h-10 px-4">Cancel</Button><Button disabled className="min-h-10 px-4">Unavailable</Button></div>
          </Example>
        </Section>
        <Section id="inputs" title="Input" description="Keep the label, clear focus and validation close to the field. Use a touch-sized input to avoid crowding the keyboard.">
          <Example source="components/ui/input.tsx" code={'<Input\n  id="catalog-search"\n  className="h-11 pl-9 pr-3 text-base"\n  placeholder="Track, artist or album…"\n/>'}><InputExample /></Example>
        </Section>
        <Section id="tabs" title="Tabs" description="Use stable labels and a visible selected state. Navigate the list with arrow keys.">
          <Example source="components/ui/tabs.tsx" code={'<Tabs defaultValue="latest">\n  <TabsList>\n    <TabsTrigger value="latest">Latest</TabsTrigger>\n    <TabsTrigger value="following">Following</TabsTrigger>\n  </TabsList>\n  <TabsContent value="latest">Latest reviews</TabsContent>\n  <TabsContent value="following">Following reviews</TabsContent>\n</Tabs>'}><Tabs defaultValue="latest"><TabsList><TabsTrigger value="latest">Latest</TabsTrigger><TabsTrigger value="following">Following</TabsTrigger></TabsList><TabsContent value="latest">Latest reviews</TabsContent><TabsContent value="following">Following reviews</TabsContent></Tabs></Example>
        </Section>
        <Section id="dialog" title="Dialog" description="Keep the context and restore focus after dismissal. Press Escape or use the close button.">
          <Example source="components/ui/dialog.tsx" code={'<Dialog>\n  <DialogTrigger asChild><Button>Open dialog</Button></DialogTrigger>\n  <DialogContent>\n    <DialogTitle>Leave this draft?</DialogTitle>\n    <DialogDescription>Nothing will be deleted.</DialogDescription>\n  </DialogContent>\n</Dialog>'}><DialogExample /></Example>
        </Section>
        <Section id="loading" title="Skeleton" description="Preserve the geometry of the eventual result. For page-level loading, use a stationary placeholder.">
          <Example source="components/ui/skeleton.tsx" code={'<Skeleton className="size-20 shrink-0 animate-none" />\n<Skeleton className="h-3 w-40 max-w-full animate-none" />'}><div aria-label="Structural loading example" className="flex w-full max-w-sm items-start gap-4"><Skeleton className="size-20 shrink-0 animate-none"/><div className="flex min-w-0 flex-1 flex-col gap-3 pt-1"><Skeleton className="h-3 w-40 max-w-full animate-none"/><Skeleton className="h-3 w-full animate-none"/><Skeleton className="h-3 w-2/3 animate-none"/></div></div></Example>
        </Section>
        <Section id="rating" title="Rating" description="The same half-star rating control used by the review composer. Use arrow keys for half steps, Home or End for the limits.">
          <Example source="components/reviews/rating-stars.tsx" code={'<RatingStars value={rating} onChange={setRating} />'}><RatingExample /></Example>
        </Section>
        <footer className="design-footer"><span>Kocteau Design System</span><a href="https://github.com/francozeta/kocteau/blob/main/DESIGN.md">Design contract ↗</a></footer>
      </main>
    </div>
  </div>;
}

createRoot(document.getElementById("root")!).render(<Catalog />);
