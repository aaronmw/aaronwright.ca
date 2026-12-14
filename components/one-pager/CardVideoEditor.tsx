import { cn } from '@/lib/cn'
import { useId, useState } from 'react'
import {
  validateMosaicLoop,
  validateSegmentSpeed,
  MIN_SEGMENT_SPEED,
} from '../mosaic/composition'
import { addSegment } from '../mosaic/segmentEditing'
import type { MosaicProject, MosaicSegment } from '../mosaic/types'
import { useMosaicSegmentDrag } from '../mosaic/useMosaicSegmentDrag'
import { CardFramingPreview } from './CardFramingPreview'
import styles from './CardVideoEditor.module.css'

type EditorProps = {
  project: MosaicProject
  change: (segments: MosaicSegment[] | undefined) => void
}

function NumberField({
  label,
  value,
  min,
  max,
  validate,
  change,
}: {
  label: string
  value: number
  min: number
  max?: number
  validate: (value: number) => string | null
  change: (value: number) => void
}) {
  const [draft, setDraft] = useState<{
    value: string
    error: string | null
  } | null>(null)
  const errorId = useId()
  return (
    <>
      <label className="dp-row">
        <span className="dp-label">{label}</span>
        <input
          type="number"
          min={min}
          max={max}
          step="any"
          value={draft?.value ?? value}
          aria-invalid={Boolean(draft?.error)}
          aria-describedby={draft?.error ? errorId : undefined}
          onChange={event => {
            const input = event.currentTarget
            const next = input.valueAsNumber
            const error = validate(next)
            setDraft({ value: input.value, error })
            if (!error) change(next)
          }}
          onBlur={() => setDraft(null)}
        />
      </label>
      {draft?.error && (
        <div
          className="dp-custom dp-status"
          id={errorId}
          role="status"
        >
          {draft.error}
        </div>
      )}
    </>
  )
}

function FadeField({
  edge,
  segment,
  change,
}: {
  edge: 'fadeIn' | 'fadeOut'
  segment: MosaicSegment
  change: (segment: MosaicSegment) => void
}) {
  const colorKey = `${edge}Color` as const
  return (
    <label className="dp-row">
      <span className="dp-label">{edge === 'fadeIn' ? 'Fade in from' : 'Fade out to'}</span>
      <select
        value={segment[edge] ? (segment[colorKey] ?? 'black') : 'off'}
        onChange={event => {
          const color = event.currentTarget.value
          change(
            color === 'black' || color === 'white'
              ? { ...segment, [edge]: true, [colorKey]: color }
              : { ...segment, [edge]: false },
          )
        }}
      >
        <option value="off">Off</option>
        <option value="black">Black</option>
        <option value="white">White</option>
      </select>
    </label>
  )
}

function supportedSpeed(speed: number) {
  const error = validateSegmentSpeed(speed)
  if (error) return error
  try {
    document.createElement('video').playbackRate = speed
    return null
  } catch {
    return 'This browser can’t play video at that speed.'
  }
}

export function CardVideoEditor(props: EditorProps) {
  const media = props.project.media[0]
  return media?.video && !media.comparison ? (
    <VideoEditor
      key={JSON.stringify([media.id, media.src])}
      {...props}
    />
  ) : null
}

function VideoEditor({ project, change }: EditorProps) {
  const media = project.media[0]
  const [duration, setDuration] = useState(0)
  const [failed, setFailed] = useState(false)
  const [selection, setSelection] = useState({
    index: 0,
    revision: 0,
    mode: 'segment' as 'segment' | 'sequence',
  })
  const [finished, setFinished] = useState(false)
  const [userInitiated, setUserInitiated] = useState(false)
  const timelineHelp = useId()
  const segments: MosaicSegment[] = media.segments?.length
    ? media.segments
    : [
        {
          id: 'full-video',
          start: 0,
          end: duration,
          fadeIn: false,
          fadeOut: false,
        },
      ]
  const index = Math.min(selection.index, segments.length - 1)
  const clip = segments[index]
  const playingAll = selection.mode === 'sequence' && !finished

  function select(index: number) {
    setFinished(false)
    setSelection(previous => ({
      index,
      mode: 'segment',
      revision: previous.revision + 1,
    }))
  }
  function loopSelected() {
    setUserInitiated(true)
    select(index)
  }
  function edit(next: MosaicSegment[] | undefined, nextIndex: number) {
    select(nextIndex)
    change(next)
  }
  function replace(next: MosaicSegment) {
    edit(
      segments.map((item, i) => (i === index ? next : item)),
      index,
    )
  }
  function reorder(offset: number) {
    const next = [...segments]
    next.splice(index, 1)
    next.splice(index + offset, 0, clip)
    edit(next, index + offset)
  }
  const drag = useMosaicSegmentDrag({
    segments,
    duration,
    disabled: !duration,
    select,
    change: edit,
  })
  const percent = (seconds: number) =>
    duration ? (seconds / duration) * 100 : 0

  return (
    <section
      className="dp-group-fields"
      aria-label="Card video editor"
      onErrorCapture={event => {
        if (event.target instanceof HTMLVideoElement) setFailed(true)
      }}
    >
      <CardFramingPreview
        project={project}
        preview={{
          ...selection,
          index,
          userInitiated,
          onComplete: () => setFinished(true),
        }}
        composition={clip.composition ?? project.composition}
        canFrame={Boolean(duration) && selection.mode === 'segment'}
        onDuration={(_, seconds) => setDuration(seconds)}
        loop={loopSelected}
        change={composition => replace({ ...clip, composition })}
      />
      {!duration && (
        <p
          role="status"
          className="dp-custom dp-status"
        >
          {failed
            ? 'Couldn’t load the cover video.'
            : 'Loading video duration…'}
        </p>
      )}
      <fieldset
        disabled={!duration}
        className="dp-group-fields m-0 border-0 p-0"
        aria-label="Video segments"
      >
        <label className="dp-row">
          <span className="dp-label">Segment</span>
          <select
            value={index}
            onChange={event => select(Number(event.currentTarget.value))}
          >
            {segments.map((item, i) => (
              <option
                key={item.id ?? i}
                value={i}
              >
                {i + 1} · {item.start.toFixed(2)}–{item.end.toFixed(2)}s
              </option>
            ))}
          </select>
        </label>
        <div className={`dp-actions ${styles.actions}`}>
          <button
            type="button"
            className="dp-button"
            onClick={() =>
              edit(
                addSegment(
                  segments,
                  index,
                  duration,
                  crypto.getRandomValues(new Uint32Array(4)).join('-'),
                ),
                index + 1,
              )
            }
          >
            Add segment
          </button>
          <button
            type="button"
            className="dp-button"
            disabled={!media.segments?.length}
            onClick={() => {
              const next = segments.filter((_, i) => i !== index)
              edit(next.length ? next : undefined, Math.max(0, index - 1))
            }}
          >
            Remove
          </button>
          <button
            type="button"
            className="dp-button"
            disabled={index === 0}
            onClick={() => reorder(-1)}
          >
            Move earlier
          </button>
          <button
            type="button"
            className="dp-button"
            disabled={index === segments.length - 1}
            onClick={() => reorder(1)}
          >
            Move later
          </button>
        </div>
        <div className="dp-custom">
          <div className={cn(styles.timeline, 'relative')}>
            <span
              id={timelineHelp}
              className="sr-only"
            >
              Drag to move a segment. Arrow keys move it by a tenth of a second.
              Hold Shift to move it by a second.
            </span>
            <div className={cn(styles.track, 'absolute')}>
              {segments.map((item, i) => (
                <button
                  key={item.id ?? i}
                  type="button"
                  className={cn(styles.bar, 'absolute cursor-grab touch-none p-0')}
                  aria-pressed={i === index}
                  aria-label={`Move segment ${i + 1}`}
                  aria-describedby={timelineHelp}
                  style={{
                    left: `${percent(item.start)}%`,
                    width: `${percent(item.end - item.start)}%`,
                  }}
                  onPointerDown={event => drag.start(event, i)}
                  onPointerMove={drag.move}
                  onPointerUp={drag.end}
                  onPointerCancel={drag.end}
                  onLostPointerCapture={drag.end}
                  onKeyDown={event => drag.key(event, i)}
                  onClick={event => {
                    if (!event.detail) select(i)
                  }}
                />
              ))}
            </div>
            {(['start', 'end'] as const).map(edge => (
              <input
                key={edge}
                type="range"
                className={cn(styles.handle, 'pointer-events-none absolute m-0 box-border w-full touch-none appearance-none bg-transparent p-0')}
                data-edge={edge}
                aria-label={`Drag loop ${edge}`}
                aria-valuetext={`${clip[edge].toFixed(2)} seconds`}
                min={0}
                max={duration || 1}
                step={0.01}
                value={clip[edge]}
                onChange={event => {
                  const raw = event.currentTarget.valueAsNumber
                  const next =
                    edge === 'start'
                      ? Math.max(0, Math.min(raw, clip.end - 0.01))
                      : Math.min(duration, Math.max(raw, clip.start + 0.01))
                  replace({ ...clip, [edge]: next })
                }}
              />
            ))}
          </div>
          <div
            className={cn(styles.scale, 'flex flex-wrap items-center justify-between gap-[4px] tabular-nums')}
            aria-hidden="true"
          >
            <span>0s</span>
            <span>{duration.toFixed(2)}s</span>
          </div>
        </div>
        {(['start', 'end'] as const).map(edge => (
          <NumberField
            key={edge}
            label={edge === 'start' ? 'Loop start (s)' : 'Loop end (s)'}
            value={clip[edge]}
            min={0}
            max={duration}
            validate={value =>
              validateMosaicLoop({ ...clip, [edge]: value }, duration)
            }
            change={value => replace({ ...clip, [edge]: value })}
          />
        ))}
        <NumberField
          label="Speed (×)"
          min={MIN_SEGMENT_SPEED}
          value={clip.speed ?? 1}
          validate={supportedSpeed}
          change={speed => replace({ ...clip, speed })}
        />
        <FadeField
          edge="fadeIn"
          segment={clip}
          change={replace}
        />
        <FadeField
          edge="fadeOut"
          segment={clip}
          change={replace}
        />
        <div className={`dp-actions ${styles.actions}`}>
          <button
            type="button"
            className="dp-button"
            aria-pressed={selection.mode === 'segment'}
            onClick={loopSelected}
          >
            Loop segment
          </button>
          <button
            type="button"
            className="dp-button"
            onClick={() => {
              if (playingAll) select(index)
              else {
                setUserInitiated(true)
                setFinished(false)
                setSelection(previous => ({
                  ...previous,
                  mode: 'sequence',
                  revision: previous.revision + 1,
                }))
              }
            }}
          >
            {playingAll ? 'Stop' : 'Play All'}
          </button>
          <button
            type="button"
            className="dp-button"
            disabled={!media.segments?.length}
            onClick={() => edit(undefined, 0)}
          >
            Use full video
          </button>
        </div>
      </fieldset>
    </section>
  )
}
