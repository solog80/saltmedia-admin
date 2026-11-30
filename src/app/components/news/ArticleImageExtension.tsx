"use client"

import React, { useEffect, useRef, useState } from "react"
import Image from "@tiptap/extension-image"
import { mergeAttributes, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react"
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Captions,
  Tag,
  Trash2,
} from "lucide-react"
import { cn } from "@/lib/utils"

export type ImageAlign = "left" | "center" | "right"

const WIDTH_PRESETS = ["25%", "50%", "75%", "100%"] as const
const MIN_WIDTH_PCT = 15
const MAX_WIDTH_PCT = 100

function normalizeWidth(raw?: string | null): string {
  if (!raw) return "100%"
  const trimmed = raw.trim()
  if (!trimmed) return "100%"
  if (trimmed.endsWith("%")) {
    const n = parseFloat(trimmed)
    if (!Number.isFinite(n)) return "100%"
    const clamped = Math.max(MIN_WIDTH_PCT, Math.min(MAX_WIDTH_PCT, Math.round(n)))
    return `${clamped}%`
  }
  if (/^\d+(\.\d+)?px$/i.test(trimmed)) {
    return trimmed.toLowerCase()
  }
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return `${Math.round(parseFloat(trimmed))}px`
  }
  return "100%"
}

function buildFigureStyle(width: string, align: ImageAlign): string {
  const w = normalizeWidth(width)
  const isFull = w === "100%"
  if (align === "left" && !isFull) {
    return `width: ${w}; max-width: 100%; float: left; margin: 0.25em 1.25em 0.75em 0; text-align: left;`
  }
  if (align === "right" && !isFull) {
    return `width: ${w}; max-width: 100%; float: right; margin: 0.25em 0 0.75em 1.25em; text-align: left;`
  }
  return `width: ${w}; max-width: 100%; margin: 1em auto; text-align: center;`
}

function parseAlignFromElement(el: HTMLElement, fallbackImg?: HTMLElement | null): ImageAlign {
  const dataAlign = el.getAttribute("data-align") || fallbackImg?.getAttribute("data-align")
  if (dataAlign === "left" || dataAlign === "right" || dataAlign === "center") {
    return dataAlign
  }
  const floatVal = el.style.float || fallbackImg?.style.float
  if (floatVal === "left") return "left"
  if (floatVal === "right") return "right"
  return "center"
}

function ArticleImageView({
  node,
  updateAttributes,
  selected,
  deleteNode,
  editor,
  getPos,
}: NodeViewProps) {
  const src = String(node.attrs.src || "")
  const alt = String(node.attrs.alt || "")
  const caption = String(node.attrs.caption || "")
  const align = (node.attrs.align as ImageAlign) || "center"
  const savedWidth = normalizeWidth(node.attrs.width as string | undefined)

  const figureRef = useRef<HTMLElement>(null)
  const captionInputRef = useRef<HTMLInputElement>(null)
  const altInputRef = useRef<HTMLInputElement>(null)

  const [resizing, setResizing] = useState(false)
  const [liveWidthPct, setLiveWidthPct] = useState<number | null>(null)
  const [showAltInput, setShowAltInput] = useState(false)
  const [captionFocused, setCaptionFocused] = useState(false)
  const [localCaption, setLocalCaption] = useState(caption)
  const [localAlt, setLocalAlt] = useState(alt)

  // Keep local inputs in sync if attributes change externally (e.g. Undo/Redo).
  useEffect(() => {
    setLocalCaption(caption)
  }, [caption])

  useEffect(() => {
    setLocalAlt(alt)
  }, [alt])

  // Collapse the inline Alt bar when deselected.
  useEffect(() => {
    if (!selected && !captionFocused) {
      setShowAltInput(false)
    }
  }, [selected, captionFocused])

  const displayWidth = liveWidthPct !== null ? `${liveWidthPct}%` : savedWidth
  const isFullWidth = displayWidth === "100%"
  const isActive = selected || resizing || captionFocused || showAltInput

  const selectThisNode = () => {
    if (typeof getPos === "function") {
      const pos = getPos()
      if (typeof pos === "number") {
        editor.commands.setNodeSelection(pos)
      }
    }
  }

  const handleSetWidth = (w: string) => {
    updateAttributes({ width: w })
  }

  const handleSetAlign = (nextAlign: ImageAlign) => {
    // When floating left/right from a full-width image, step down to 50% so
    // text wrapping takes effect immediately; user can still drag to any width.
    if ((nextAlign === "left" || nextAlign === "right") && savedWidth === "100%") {
      updateAttributes({ align: nextAlign, width: "50%" })
    } else {
      updateAttributes({ align: nextAlign })
    }
  }

  const startResize = (direction: "left" | "right" | "corner") => (e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    selectThisNode()

    const figEl = figureRef.current
    if (!figEl) return
    const editorEl = figEl.closest(".tiptap") as HTMLElement | null
    const containerWidth = editorEl?.clientWidth || figEl.parentElement?.clientWidth || 640
    const startWidthPx = figEl.getBoundingClientRect().width
    const startX = e.clientX
    const multiplier = align === "center" && direction !== "corner" ? 2 : 1

    setResizing(true)
    let latestPct = Math.max(
      MIN_WIDTH_PCT,
      Math.min(MAX_WIDTH_PCT, Math.round((startWidthPx / containerWidth) * 100))
    )
    setLiveWidthPct(latestPct)

    const onMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX
      const signedDx = direction === "left" ? -dx : dx
      const nextPx = startWidthPx + signedDx * multiplier
      const pct = Math.max(
        MIN_WIDTH_PCT,
        Math.min(MAX_WIDTH_PCT, Math.round((nextPx / containerWidth) * 100))
      )
      latestPct = pct
      setLiveWidthPct(pct)
      if (figEl.parentElement) {
        figEl.parentElement.style.width = `${pct}%`
      }
    }

    const onUp = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
      setResizing(false)
      setLiveWidthPct(null)
      updateAttributes({ width: `${latestPct}%` })
    }

    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
  }

  return (
    <NodeViewWrapper
      as="figure"
      ref={figureRef}
      data-align={align}
      className={cn(
        "group relative m-0 w-full select-none",
        align === "center" || isFullWidth ? "text-center" : "text-left"
      )}
    >
      {/* Floating manipulation toolbar above selected image */}
      {isActive && (
        <div
          contentEditable={false}
          onMouseDown={(e) => e.stopPropagation()}
          className="mb-1.5 flex flex-wrap items-center justify-center gap-1 rounded-lg border border-white/15 bg-zinc-900/95 px-2 py-1 text-xs text-white/80 shadow-xl backdrop-blur-md"
        >
          {/* Width presets */}
          <div className="flex items-center gap-0.5">
            {WIDTH_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                title={`Set width to ${preset}`}
                onClick={() => handleSetWidth(preset)}
                className={cn(
                  "rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                  displayWidth === preset
                    ? "bg-blue-500 text-white"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                )}
              >
                {preset}
              </button>
            ))}
            {!WIDTH_PRESETS.includes(displayWidth as (typeof WIDTH_PRESETS)[number]) && (
              <span className="ml-0.5 rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-medium text-blue-300">
                {displayWidth}
              </span>
            )}
          </div>

          <span className="mx-0.5 h-4 w-px bg-white/15" />

          {/* Alignment controls */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              title="Align left (wrap text)"
              onClick={() => handleSetAlign("left")}
              className={cn(
                "rounded p-1 transition-colors cursor-pointer",
                align === "left" && !isFullWidth
                  ? "bg-blue-500 text-white"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
              )}
            >
              <AlignLeft size={13} />
            </button>
            <button
              type="button"
              title="Align center"
              onClick={() => handleSetAlign("center")}
              className={cn(
                "rounded p-1 transition-colors cursor-pointer",
                align === "center" || isFullWidth
                  ? "bg-blue-500 text-white"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
              )}
            >
              <AlignCenter size={13} />
            </button>
            <button
              type="button"
              title="Align right (wrap text)"
              onClick={() => handleSetAlign("right")}
              className={cn(
                "rounded p-1 transition-colors cursor-pointer",
                align === "right" && !isFullWidth
                  ? "bg-blue-500 text-white"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
              )}
            >
              <AlignRight size={13} />
            </button>
          </div>

          <span className="mx-0.5 h-4 w-px bg-white/15" />

          {/* Caption & Alt text shortcuts */}
          <button
            type="button"
            title="Edit caption"
            onClick={() => {
              setCaptionFocused(true)
              setTimeout(() => captionInputRef.current?.focus(), 0)
            }}
            className={cn(
              "flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] transition-colors cursor-pointer",
              caption || captionFocused
                ? "bg-white/15 text-white"
                : "text-white/70 hover:bg-white/10 hover:text-white"
            )}
          >
            <Captions size={13} />
            <span>Caption</span>
          </button>

          <button
            type="button"
            title="Edit alt text (SEO / accessibility)"
            onClick={() => {
              setShowAltInput((prev) => {
                const next = !prev
                if (next) setTimeout(() => altInputRef.current?.focus(), 0)
                return next
              })
            }}
            className={cn(
              "flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] transition-colors cursor-pointer",
              showAltInput || alt
                ? "bg-white/15 text-white"
                : "text-white/70 hover:bg-white/10 hover:text-white"
            )}
          >
            <Tag size={12} />
            <span>Alt</span>
          </button>

          <span className="mx-0.5 h-4 w-px bg-white/15" />

          {/* Remove image */}
          <button
            type="button"
            title="Remove image"
            onClick={() => deleteNode()}
            className="rounded p-1 text-red-400 transition-colors hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
          >
            <Trash2 size={13} />
          </button>
        </div>
      )}

      {/* Optional inline Alt text editor */}
      {showAltInput && (
        <div
          contentEditable={false}
          onMouseDown={(e) => e.stopPropagation()}
          className="mb-1.5 flex items-center gap-2 rounded-md border border-white/15 bg-zinc-900/95 px-2.5 py-1.5 text-xs"
        >
          <span className="shrink-0 text-[11px] font-medium text-white/50">Alt text</span>
          <input
            ref={altInputRef}
            type="text"
            value={localAlt}
            placeholder="Describe this image for accessibility & SEO…"
            onChange={(e) => {
              setLocalAlt(e.target.value)
              updateAttributes({ alt: e.target.value })
            }}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === "Enter" || e.key === "Escape") {
                e.preventDefault()
                setShowAltInput(false)
              }
            }}
            className="w-full bg-transparent text-xs text-white placeholder-white/35 outline-none"
          />
        </div>
      )}

      {/* Image frame + drag-to-resize handles */}
      <div
        onClick={selectThisNode}
        className={cn(
          "relative overflow-hidden rounded-md transition-shadow",
          isActive
            ? "ring-2 ring-blue-500 ring-offset-2 ring-offset-zinc-900"
            : "hover:ring-1 hover:ring-white/30"
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={localAlt || localCaption}
          draggable={false}
          className="block h-auto w-full rounded-md"
          style={{ margin: 0 }}
        />

        {/* Live width indicator badge while dragging */}
        {resizing && liveWidthPct !== null && (
          <div className="pointer-events-none absolute right-2 top-2 rounded bg-black/80 px-2 py-0.5 text-xs font-semibold text-white shadow">
            {liveWidthPct}%
          </div>
        )}

        {/* Left edge drag handle */}
        <div
          role="separator"
          data-resize-handle=""
          aria-label="Resize image from left edge"
          onPointerDown={startResize("left")}
          className={cn(
            "absolute inset-y-0 left-0 flex w-3 cursor-ew-resize items-center justify-center transition-opacity",
            isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          )}
        >
          <span className="h-10 w-1.5 rounded-full border border-black/40 bg-white/90 shadow" />
        </div>

        {/* Right edge drag handle */}
        <div
          role="separator"
          data-resize-handle=""
          aria-label="Resize image from right edge"
          onPointerDown={startResize("right")}
          className={cn(
            "absolute inset-y-0 right-0 flex w-3 cursor-ew-resize items-center justify-center transition-opacity",
            isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          )}
        >
          <span className="h-10 w-1.5 rounded-full border border-black/40 bg-white/90 shadow" />
        </div>

        {/* Bottom-right corner resize grip */}
        <div
          role="separator"
          data-resize-handle=""
          aria-label="Resize image from corner"
          onPointerDown={startResize("corner")}
          className={cn(
            "absolute bottom-1 right-1 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border-2 border-white bg-blue-500 shadow transition-opacity",
            isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          )}
        />
      </div>

      {/* Inline caption input */}
      {(isActive || localCaption.length > 0) && (
        <figcaption
          contentEditable={false}
          onMouseDown={(e) => e.stopPropagation()}
          className="mt-1.5"
        >
          <input
            ref={captionInputRef}
            type="text"
            value={localCaption}
            placeholder="Write a caption…"
            onFocus={() => setCaptionFocused(true)}
            onBlur={() => setCaptionFocused(false)}
            onChange={(e) => {
              setLocalCaption(e.target.value)
              updateAttributes({ caption: e.target.value })
            }}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === "Enter" || e.key === "Escape") {
                e.preventDefault()
                e.currentTarget.blur()
                editor.commands.focus()
              }
            }}
            className={cn(
              "w-full rounded px-2 py-1 text-xs italic text-zinc-300 placeholder-zinc-500 outline-none transition-colors",
              align === "center" || isFullWidth ? "text-center" : "text-left",
              captionFocused
                ? "bg-white/10 ring-1 ring-blue-500/60"
                : "bg-transparent hover:bg-white/5"
            )}
          />
        </figcaption>
      )}
    </NodeViewWrapper>
  )
}

export const ArticleImage = Image.extend({
  name: "image",
  draggable: true,

  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: "100%",
      },
      align: {
        default: "center",
      },
      caption: {
        default: "",
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: "figure",
        priority: 60,
        getAttrs: (node) => {
          if (!(node instanceof HTMLElement)) return false
          const img = node.querySelector("img[src]") as HTMLElement | null
          if (!img) return false
          const figcaption = node.querySelector("figcaption")
          const widthRaw =
            node.style.width ||
            img.style.width ||
            img.getAttribute("width") ||
            ""
          return {
            src: img.getAttribute("src"),
            alt: img.getAttribute("alt") || "",
            title: img.getAttribute("title") || null,
            width: normalizeWidth(widthRaw),
            align: parseAlignFromElement(node, img),
            caption: figcaption?.textContent?.trim() || "",
          }
        },
      },
      {
        tag: "img[src]",
        priority: 50,
        getAttrs: (node) => {
          if (!(node instanceof HTMLElement)) return false
          if (node.closest("figure")) return false
          const widthRaw = node.style.width || node.getAttribute("width") || ""
          return {
            src: node.getAttribute("src"),
            alt: node.getAttribute("alt") || "",
            title: node.getAttribute("title") || null,
            width: normalizeWidth(widthRaw),
            align: parseAlignFromElement(node),
            caption: "",
          }
        },
      },
    ]
  },

  renderHTML({ node }) {
    const src = String(node.attrs.src || "")
    const caption = String(node.attrs.caption || "").trim()
    const alt = String(node.attrs.alt || "") || caption
    const title = node.attrs.title ? String(node.attrs.title) : undefined
    const width = normalizeWidth(node.attrs.width as string | undefined)
    const align = (node.attrs.align as ImageAlign) || "center"

    const imgAttrs = mergeAttributes(this.options.HTMLAttributes, {
      src,
      alt,
      ...(title ? { title } : {}),
      style: "width: 100%; height: auto; display: block; border-radius: 6px;",
    })

    const figureAttrs = {
      "data-align": align,
      style: buildFigureStyle(width, align),
    }

    if (caption) {
      return [
        "figure",
        figureAttrs,
        ["img", imgAttrs],
        [
          "figcaption",
          {
            style:
              "font-size: 0.85em; color: #666; margin-top: 0.45em; font-style: italic; line-height: 1.4;",
          },
          caption,
        ],
      ]
    }

    return ["figure", figureAttrs, ["img", imgAttrs]]
  },

  addNodeView() {
    return ReactNodeViewRenderer(ArticleImageView, {
      attrs: ({ node }) => {
        const w = normalizeWidth(node.attrs.width as string | undefined)
        const align = (node.attrs.align as ImageAlign) || "center"
        return {
          style: buildFigureStyle(w, align),
        }
      },
      stopEvent: ({ event }) => {
        const target = event.target
        if (target instanceof HTMLElement) {
          if (target.closest("input, textarea, button, [data-resize-handle]")) {
            return true
          }
        }
        return false
      },
    })
  },
})
