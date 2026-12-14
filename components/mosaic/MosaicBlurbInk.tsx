import {
  MosaicRectangleInk,
  type MosaicRectangleRefs,
} from './MosaicRectangleInk'

export function MosaicBlurbInk({
  bindings,
}: {
  bindings: MosaicRectangleRefs
}) {
  return (
    <MosaicRectangleInk
      {...bindings}
      className="pointer-events-none absolute inset-0 size-full overflow-hidden"
    />
  )
}
