"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
type Asset = { id: string; bucket: string; original_name: string; content_type: string; size_bytes: number; url: string | null };
async function send(file: File, kind: string) {
  const form = new FormData(); form.set("file", file); form.set("kind", kind);
  const response = await fetch("/api/admin/media", { method: "POST", body: form });
  const data = await response.json(); if (!response.ok) throw new Error(data.error || "The file could not be uploaded."); return data.asset as Asset;
}
export function AdminImageUpload({ onUploaded, label = "Upload image" }: { onUploaded: (url: string) => void; label?: string }) {
  const [enabled, setEnabled] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [library, setLibrary] = useState<Asset[]>([]), [libraryOpen, setLibraryOpen] = useState(false);
  useEffect(() => { let active = true; fetch("/api/admin/media?status=1").then(r => r.json()).then(data => { if (active) setEnabled(data.enabled === true); }).catch(() => {}); return () => { active = false; }; }, []);
  async function showLibrary() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/media", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The media library could not be loaded.");
      setLibrary((data.assets as Asset[]).filter((asset) => asset.bucket === "dioka-products" && asset.url));
      setLibraryOpen(true);
    } catch (error) { setError(error instanceof Error ? error.message : "The media library could not be loaded."); }
    finally { setBusy(false); }
  }
  return <div>
    <label>{label}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/tiff,image/heic,image/heif" disabled={!enabled || busy} onChange={async e => { const input = e.currentTarget, file = input.files?.[0]; if (!file) return; setBusy(true); setError(""); try { const asset = await send(file, "image"); if (asset.url) onUploaded(asset.url); } catch (error) { setError(error instanceof Error ? error.message : "Upload failed."); } finally { setBusy(false); input.value = ""; } }}/></label>
    <small>{busy ? "Working…" : enabled ? "JPG, PNG, WebP, AVIF, GIF, TIFF, HEIC or HEIF; up to 8 MB. Images are optimized before storage." : "Connect Supabase to upload images, or enter an existing image URL above."}</small>
    {enabled && <button type="button" className="atelier-text-button" disabled={busy} onClick={() => void showLibrary()}>{busy ? "Loading media…" : "Choose from media library"}</button>}
    {libraryOpen && <div role="group" aria-label="Choose an image from the media library" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))", gap: 10, margin: "12px 0" }}>
      {library.map((asset) => <button key={asset.id} type="button" aria-label={`Select ${asset.original_name}`} title={asset.original_name} onClick={() => { if (asset.url) onUploaded(asset.url); setLibraryOpen(false); }} style={{ border: "1px solid #d8e0d9", padding: 6, background: "#f4f5f2", cursor: "pointer" }}>
        <span role="img" aria-label={asset.original_name} style={{ display: "block", width: "100%", aspectRatio: "1", backgroundImage: `url("${asset.url}")`, backgroundPosition: "center", backgroundRepeat: "no-repeat", backgroundSize: "contain" }} />
        <small style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{asset.original_name}</small>
      </button>)}
      {!library.length && <p>No uploaded product images yet. Upload an image above first.</p>}
      <button type="button" className="atelier-text-button" onClick={() => setLibraryOpen(false)}>Close image library</button>
    </div>}
    {error && <p role="alert" className="atelier-error">{error}</p>}
  </div>;
}
export function ProductImageUpload({ value, onUploaded }: { value: string; onUploaded: (url: string) => void }) {
  return <div>
    {value ? <div role="img" aria-label="Selected product image preview" style={{ width: "100%", maxWidth: 320, aspectRatio: "1", margin: "12px 0", backgroundImage: `url("${value}")`, backgroundColor: "#f4f5f2", backgroundPosition: "center", backgroundRepeat: "no-repeat", backgroundSize: "contain" }} /> : <p role="status">Choose or upload an image to preview the new product here.</p>}
    <AdminImageUpload label="Upload a product image" onUploaded={onUploaded}/>
  </div>;
}
export function AdminMedia() {
  const [assets, setAssets] = useState<Asset[]>([]), [enabled, setEnabled] = useState(false), [busy, setBusy] = useState(false), [kind, setKind] = useState("image"), [error, setError] = useState(""), [notice, setNotice] = useState("");
  async function refresh() { try { const response = await fetch("/api/admin/media", { cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Files unavailable."); setEnabled(data.enabled); setAssets(data.assets); } catch (error) { setError(error instanceof Error ? error.message : "Files unavailable."); } }
  useEffect(() => {
    let active = true;
    fetch("/api/admin/media", { cache: "no-store" }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Files unavailable.");
      if (active) { setEnabled(data.enabled); setAssets(data.assets); }
    }).catch(error => { if (active) setError(error instanceof Error ? error.message : "Files unavailable."); });
    return () => { active = false; };
  }, []);
  return <section className="atelier-card" style={{ padding: 28 }}><h2>Your media library.</h2><p>Product images are public. PDF documents stay private and open through a temporary link.</p>{!enabled && <p>Connect the store&apos;s Supabase project to enable uploads.</p>}<form onSubmit={async e => { e.preventDefault(); const form = e.currentTarget, file = (form.elements.namedItem("file") as HTMLInputElement).files?.[0]; if (!file) return; setBusy(true); setError(""); setNotice(""); try { await send(file, kind); form.reset(); setNotice("File uploaded."); await refresh(); } catch (error) { setError(error instanceof Error ? error.message : "Upload failed."); } finally { setBusy(false); } }}><label>File type<select value={kind} onChange={e => setKind(e.target.value)}><option value="image">Public product image</option><option value="document">Private PDF document</option></select></label><label>Choose file<input name="file" type="file" required disabled={!enabled || busy} accept={kind === "image" ? "image/jpeg,image/png,image/webp,image/avif,image/gif,image/tiff,image/heic,image/heif" : "application/pdf"}/></label><small>Maximum source size: 8 MB. Images are resized and compressed into WebP before storage.</small><button className="atelier-primary" disabled={!enabled || busy} style={{ margin: "16px 0" }}>{busy ? "Uploading…" : "Upload file"}</button></form>{error && <p role="alert" className="atelier-error">{error}</p>}{notice && <p role="status">{notice}</p>}<button type="button" className="atelier-text-button" onClick={() => { setError(""); void refresh(); }}>Refresh files and private links</button><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20, marginTop: 24 }}>{assets.map(asset => <article key={asset.id} style={{ border: "1px solid #d8e0d9", padding: 16, minWidth: 0 }}>{asset.content_type.startsWith("image/") && asset.url && <Image src={asset.url} alt={asset.original_name} width={800} height={160} unoptimized sizes="100vw" style={{ width: "100%", height: 160, objectFit: "contain" }}/>}<p style={{ overflowWrap: "anywhere" }}>{asset.original_name}</p><small>{asset.bucket === "dioka-products" ? "Public image" : "Private document"} · {Math.ceil(asset.size_bytes / 1024)} KB</small>{asset.url && <p><a href={asset.url} target="_blank" rel="noopener noreferrer">Open file</a></p>}{asset.bucket === "dioka-products" && asset.url && <button type="button" className="atelier-text-button" onClick={async () => { try { await navigator.clipboard.writeText(asset.url!); setNotice("Image URL copied. Paste it into a product&apos;s Image URL field."); } catch { setError("Open the image and copy its address from your browser."); } }}>Copy image URL</button>}</article>)}</div>{enabled && !assets.length && <p>Your uploaded files will appear here.</p>}<small>The latest 100 uploads are shown. Private links expire after five minutes; refresh to open them again.</small></section>;
}
