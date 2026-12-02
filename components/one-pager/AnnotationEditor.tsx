import { useCallback, useEffect, useRef, useState, type FormEvent, type Ref } from 'react'
import type { AnnotationRect, AnnotationScope, SlideAnnotation } from '../mosaic/annotations'
import type { MosaicMedia } from '../mosaic/types'
import { openVideoAnnotation } from '../mosaic/ViewerAnnotations'
import { AnnotationEditorSurface } from './AnnotationEditorSurface'
import { regionPrecision } from './annotationGeometry'
import styles from './AnnotationEditor.module.css'

type TimeFields = { start: string; end: string }
type Draft = Omit<SlideAnnotation, 'time'> & { time?: TimeFields }
type Options = {
  media: MosaicMedia
  change: (scope: AnnotationScope, notes: SlideAnnotation[]) => void
  reveal: (scope: 'before' | 'after') => void
  getTarget: (scope: AnnotationScope) => HTMLElement | null
  getVideo: () => HTMLVideoElement | null
}
const defaultRect: AnnotationRect = {
  x: 0.25,
  y: 0.25,
  width: 0.5,
  height: 0.5,
}
const axes = { x: 'Left', y: 'Top', width: 'Width', height: 'Height' } as const
const percent = (fraction: number) => Number((fraction * 100).toFixed(2))
const seconds = (time: number) => String(Number(time.toFixed(3)))

function BoundsField({
  label,
  inputRef,
  value,
  min,
  max,
  change,
}: {
  label: string
  inputRef?: Ref<HTMLInputElement>
  value: number
  min: number
  max: number
  change: (value: number) => void
}) {
  // Let a partially typed percentage survive while the committed box stays valid.
  const [typing, setTyping] = useState<string | null>(null)
  return (
    <label className="dp-row">
      <span className="dp-label">{label} (%)</span>
      <input
        type="number"
        ref={inputRef}
        required
        step={0.01}
        min={percent(min)}
        max={percent(max)}
        value={typing ?? percent(value)}
        onChange={event => {
          const input = event.currentTarget
          setTyping(input.value)
          if (input.validity.valid) change(input.valueAsNumber / 100)
        }}
        onBlur={event => {
          if (event.currentTarget.validity.valid) setTyping(null)
        }}
      />
    </label>
  )
}

/** Mounted by the development viewer only, keyed to its active source media. */
export function useAnnotationEditor({ media, change, reveal, getVideo, getTarget }: Options) {
  const [side, setSide] = useState<'before' | 'after'>('before')
  const scope = media.comparison ? side : 'slide'
  const notes = media.annotations?.[scope] ?? []
  const [draft, setDraft] = useState<Draft | null>(null)
  const [drawing, setDrawing] = useState(false)
  const [error, setError] = useState('')
  const titleInput = useRef<HTMLInputElement>(null)
  const chooser = useRef<HTMLSelectElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const firstBound = useRef<HTMLInputElement>(null)
  const focusBounds = useRef(false)
  const previousDrawing = useRef(false)
  const editingId = draft?.id
  const existing = Boolean(editingId && notes.some(note => note.id === editingId))

  useEffect(() => {
    if (!drawing && editingId) {
      const target = previousDrawing.current && focusBounds.current ? firstBound : titleInput
      target.current?.focus({ preventScroll: true })
    }
    previousDrawing.current = drawing
  }, [editingId, drawing])

  function finishDrawing(placed = false) {
    focusBounds.current = !placed
    setDrawing(false)
  }

  // A loading image or an interrupted layout change can leave focus outside the surface.
  useEffect(() => {
    if (!drawing) return
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' && event.key !== 'Tab') return
      if (
        event.target instanceof Element &&
        event.target.closest('[data-annotation-editor-surface]')
      )
        return
      event.preventDefault()
      event.stopPropagation()
      focusBounds.current = true
      setDrawing(false)
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [drawing])

  const cancel = useCallback(() => {
    setDrawing(false)
    setDraft(null)
    setError('')
  }, [])
  function closeForm() {
    cancel()
    requestAnimationFrame(() =>
      (chooser.current ?? addButton.current)?.focus({ preventScroll: true }),
    )
  }
  function readyToDraw() {
    const target = getTarget(scope)
    if (!target || getComputedStyle(target).visibility !== 'visible') return false
    const frame = target.getBoundingClientRect()
    return frame.width > 0 && frame.height > 0
  }
  function begin(note?: SlideAnnotation) {
    if (scope !== 'slide') reveal(scope)
    const video = media.video ? getVideo() : null
    if (video) {
      if (note) openVideoAnnotation(video, note, false)
      else video.pause()
    }
    if (!note && readyToDraw()) setDrawing(true)
    setDraft(
      note
        ? {
            ...note,
            time: note.time && {
              start: String(note.time.start),
              end: String(note.time.end),
            },
          }
        : {
            id: `note-${crypto.getRandomValues(new Uint32Array(2)).join('-')}`,
            title: '',
            markdown: '',
            rect: { ...defaultRect },
          },
    )
    setError('')
  }
  function patchDraft(patch: Partial<Draft>) {
    setDraft(current => current && { ...current, ...patch })
    setError('')
  }
  function setTime(bound: keyof TimeFields, value: string) {
    if (draft?.time) patchDraft({ time: { ...draft.time, [bound]: value } })
  }
  function markPlayhead(bound: keyof TimeFields) {
    const video = getVideo()
    if (video && Number.isFinite(video.currentTime)) setTime(bound, seconds(video.currentTime))
    else
      setError('The video is still loading. Enter the time in seconds or try the playhead again.')
  }
  function save(event: FormEvent) {
    event.preventDefault()
    if (!draft) return
    if (!draft.title.trim()) {
      setError('Give this note a title.')
      titleInput.current?.focus()
      return
    }
    const { time, ...fields } = draft
    const note: SlideAnnotation = { ...fields, title: fields.title.trim() }
    if (time) {
      const start = Number(time.start)
      const end = Number(time.end)
      if (
        !time.start ||
        !time.end ||
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 0 ||
        end <= start
      ) {
        setError('Enter an end time after the start time.')
        return
      }
      const duration = getVideo()?.duration
      if (duration !== undefined && Number.isFinite(duration) && end > Number(seconds(duration))) {
        setError(`The video ends at ${seconds(duration)} seconds. Choose an earlier end time.`)
        return
      }
      note.time = { start, end }
    }
    change(
      scope,
      existing ? notes.map(item => (item.id === note.id ? note : item)) : [...notes, note],
    )
    closeForm()
  }

  const controls = (
    <div
      data-annotation-editor=""
      onKeyDown={event => {
        if (event.key === 'Escape' && draft && !event.nativeEvent.isComposing) {
          event.preventDefault()
          event.stopPropagation()
          if (drawing) finishDrawing()
          else closeForm()
        }
      }}
    >
      {draft ? (
        <form className={styles.fields} onSubmit={save}>
          <label className="dp-row">
            <span className="dp-label">Title</span>
            <input
              type="text"
              required
              ref={titleInput}
              value={draft.title}
              onChange={event => patchDraft({ title: event.currentTarget.value })}
            />
          </label>
          <label className={styles.body}>
            <span>Note (Markdown)</span>
            <textarea
              rows={3}
              value={draft.markdown}
              onChange={event => patchDraft({ markdown: event.currentTarget.value })}
            />
          </label>
          <div className="dp-actions">
            <button
              type="button"
              className="dp-button"
              onClick={() => {
                if (!readyToDraw()) {
                  setError(
                    'The media is still loading. Enter the bounds below or try drawing again.',
                  )
                  return
                }
                if (media.video) getVideo()?.pause()
                setDrawing(true)
              }}
            >
              Draw on media
            </button>
          </div>
          <div className={styles.bounds}>
            {(Object.keys(axes) as (keyof AnnotationRect)[]).map(key => {
              const maximum = {
                x: 1 - draft.rect.width,
                y: 1 - draft.rect.height,
                width: 1 - draft.rect.x,
                height: 1 - draft.rect.y,
              }
              return (
                <BoundsField
                  key={key}
                  label={axes[key]}
                  inputRef={key === 'x' ? firstBound : undefined}
                  value={draft.rect[key]}
                  min={key === 'x' || key === 'y' ? 0 : regionPrecision}
                  max={maximum[key]}
                  change={value => patchDraft({ rect: { ...draft.rect, [key]: value } })}
                />
              )
            })}
          </div>
          {media.video && scope === 'slide' && (
            <>
              <label className="dp-row">
                <span className="dp-label">Limit to a time range</span>
                <input
                  type="checkbox"
                  checked={Boolean(draft.time)}
                  onChange={event => {
                    const duration = getVideo()?.duration
                    patchDraft({
                      time: event.currentTarget.checked
                        ? {
                            start: '0',
                            end: duration && Number.isFinite(duration) ? seconds(duration) : '',
                          }
                        : undefined,
                    })
                  }}
                />
              </label>
              {draft.time &&
                (['start', 'end'] as const).map(bound => (
                  <div className={styles.time} key={bound}>
                    <label className="dp-row">
                      <span className="dp-label">
                        {bound === 'start' ? 'Start (s)' : 'End (s)'}
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        required
                        value={draft.time![bound]}
                        onChange={event => setTime(bound, event.currentTarget.value)}
                      />
                    </label>
                    <button
                      type="button"
                      className="dp-button"
                      aria-label={`Set ${bound} to playhead`}
                      onClick={() => markPlayhead(bound)}
                    >
                      Use playhead
                    </button>
                  </div>
                ))}
            </>
          )}
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <div className="dp-actions">
            <button className="dp-button" type="submit">
              Save note
            </button>
            <button className="dp-button" type="button" onClick={closeForm}>
              Cancel
            </button>
            {existing && (
              <button
                className="dp-button"
                type="button"
                onClick={() => {
                  change(
                    scope,
                    notes.filter(note => note.id !== draft.id),
                  )
                  closeForm()
                }}
              >
                Delete note
              </button>
            )}
          </div>
        </form>
      ) : (
        <div className={styles.fields}>
          {media.comparison && (
            <label className="dp-row">
              <span className="dp-label">Comparison side</span>
              <select
                value={side}
                onChange={event => {
                  const next = event.currentTarget.value as 'before' | 'after'
                  setSide(next)
                  reveal(next)
                }}
              >
                <option value="before">Before</option>
                <option value="after">After</option>
              </select>
            </label>
          )}
          {notes.length > 0 && (
            <label className="dp-row">
              <span className="dp-label">Edit note</span>
              <select
                ref={chooser}
                value=""
                onChange={event => {
                  const note = notes.find(item => item.id === event.currentTarget.value)
                  if (note) begin(note)
                }}
              >
                <option value="" disabled>
                  Choose a note
                </option>
                {notes.map(note => (
                  <option value={note.id} key={note.id}>
                    {note.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="dp-actions">
            <button className="dp-button" ref={addButton} type="button" onClick={() => begin()}>
              Add annotation
            </button>
          </div>
        </div>
      )}
    </div>
  )
  return {
    controls,
    editing: Boolean(draft),
    drawing,
    cancel,
    renderSurface: (target: AnnotationScope) =>
      target === scope && draft ? (
        <AnnotationEditorSurface
          key={draft.id}
          rect={draft.rect}
          drawing={drawing}
          change={rect => patchDraft({ rect })}
          finishDrawing={finishDrawing}
          cancel={closeForm}
        />
      ) : null,
  }
}
