'use client';

import { motionMs } from '@/lib/portfolioTokens'
import { useEffect } from 'react';

const INTERACTIVE_SELECTOR = [
  'button:not(:disabled)',
  'a[href]',
  'input:not(:disabled):is([type="button"], [type="submit"], [type="reset"], [type="image"])',
  '[role="button"]:not([aria-disabled="true"])',
  '[role="link"]:not([aria-disabled="true"])',
  '[data-interactive-pop="true"]',
].join(',');

function getInteractiveTarget(target: EventTarget | null) {
  if (!(target instanceof Element)) {
    return null;
  }

  const interactive = target.closest<HTMLElement>(INTERACTIVE_SELECTOR);

  if (!interactive || interactive.closest('[data-interactive-pop="off"]')) {
    return null;
  }
  // Tune and a reparented footer can live outside the page's panel host.
  if (process.env.NODE_ENV === 'development' && interactive.closest('.dp-tuning-overlay, .dp-footer')) {
    return null;
  }

  return interactive;
}

function getRenderedScale(element: Element) {
  const scale = getComputedStyle(element).scale;
  return scale === 'none' ? '1' : scale;
}

function getAnimationTargets(element: HTMLElement) {
  const companionSelector = element.dataset.interactivePopCompanion;

  if (!companionSelector) {
    return [element];
  }

  return [element, ...Array.from(document.querySelectorAll(companionSelector))];
}

export function InteractivePopEffects() {
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const animations = new WeakMap<Element, Animation>();
    const activeAnimations = new Set<Animation>();
    const pointerTargets = new Map<number, HTMLElement>();
    const releasedAt = new WeakMap<HTMLElement, number>();
    const pressCycles = new WeakMap<HTMLElement, number>();
    const depressionAnimations = new WeakMap<HTMLElement, Animation[]>();
    let keyboardTarget: HTMLElement | null = null;
    let disposed = false;

    const cancelAnimation = (element: Element) => {
      const animation = animations.get(element);

      if (!animation) {
        return;
      }

      animations.delete(element);
      activeAnimations.delete(animation);
      animation.cancel();
    };

    const runAnimation = (
      element: Element,
      keyframes: Keyframe[],
      options: KeyframeAnimationOptions,
      persist = false
    ) => {
      if (reducedMotion.matches) {
        cancelAnimation(element);
        return null;
      }

      const currentScale = getRenderedScale(element);
      cancelAnimation(element);
      const animation = element.animate(
        [{ scale: currentScale }, ...keyframes],
        options
      );

      animations.set(element, animation);
      activeAnimations.add(animation);

      if (persist) {
        return animation;
      }

      animation.addEventListener('finish', () => {
        if (animations.get(element) !== animation) {
          return;
        }

        animations.delete(element);
        activeAnimations.delete(animation);
        animation.cancel();
      });

      return animation;
    };

    const depress = (element: HTMLElement) => {
      const cycle = (pressCycles.get(element) ?? 0) + 1;
      const animations = getAnimationTargets(element).flatMap((target) => {
        const animation = runAnimation(
          target,
          [{ scale: '0.95' }],
          {
            duration: motionMs('press'),
            easing: 'cubic-bezier(0.4, 0, 1, 1)',
            fill: 'forwards',
          },
          true
        );

        return animation ? [animation] : [];
      });

      pressCycles.set(element, cycle);
      depressionAnimations.set(element, animations);
    };

    const afterDepression = (
      element: HTMLElement,
      callback: () => void
    ) => {
      const cycle = pressCycles.get(element);
      const animations = depressionAnimations.get(element) ?? [];
      const finish = () => {
        if (disposed || pressCycles.get(element) !== cycle) {
          return;
        }

        depressionAnimations.delete(element);
        callback();
      };

      if (animations.length === 0) {
        finish();
        return;
      }

      void Promise.allSettled(
        animations.map((animation) => animation.finished)
      ).then(finish);
    };

    const release = (element: HTMLElement) => {
      getAnimationTargets(element).forEach((target) => {
        runAnimation(
          target,
          [
            {
              scale: '1.1',
              offset: 0.42,
              easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
            },
            {
              scale: '0.98',
              offset: 0.72,
              easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            },
            { scale: '1', offset: 1 },
          ],
          {
            duration: motionMs('release'),
            fill: 'forwards',
          }
        );
      });
    };

    const settle = (element: HTMLElement) => {
      getAnimationTargets(element).forEach((target) => {
        runAnimation(target, [{ scale: '1' }], {
          duration: motionMs('cancelPress'),
          easing: 'ease-out',
          fill: 'forwards',
        });
      });
    };

    const markReleased = (element: HTMLElement) => {
      releasedAt.set(element, performance.now());
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) {
        return;
      }

      const target = getInteractiveTarget(event.target);

      if (!target) {
        return;
      }

      pointerTargets.set(event.pointerId, target);
      depress(target);
    };

    const handlePointerUp = (event: PointerEvent) => {
      const target = pointerTargets.get(event.pointerId);

      if (!target) {
        return;
      }

      pointerTargets.delete(event.pointerId);
      const releaseTarget = document.elementFromPoint(event.clientX, event.clientY);

      if (releaseTarget && target.contains(releaseTarget)) {
        markReleased(target);
        afterDepression(target, () => release(target));
      } else {
        afterDepression(target, () => settle(target));
      }
    };

    const handlePointerCancel = (event: PointerEvent) => {
      const target = pointerTargets.get(event.pointerId);

      if (!target) {
        return;
      }

      pointerTargets.delete(event.pointerId);
      afterDepression(target, () => settle(target));
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        (event.key !== 'Enter' && event.code !== 'Space')
      ) {
        return;
      }

      const target = getInteractiveTarget(event.target);

      if (!target) {
        return;
      }

      keyboardTarget = target;
      depress(target);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (
        !keyboardTarget ||
        (event.key !== 'Enter' && event.code !== 'Space')
      ) {
        return;
      }

      const target = keyboardTarget;
      keyboardTarget = null;
      markReleased(target);
      afterDepression(target, () => release(target));
    };

    const handleClick = (event: MouseEvent) => {
      const target = getInteractiveTarget(event.target);
      const millisecondsSinceRelease = target
        ? performance.now() - (releasedAt.get(target) ?? -Infinity)
        : Infinity;

      if (
        !target ||
        target === keyboardTarget ||
        millisecondsSinceRelease < 500
      ) {
        return;
      }

      depress(target);
      afterDepression(target, () => release(target));
    };

    const handleReducedMotionChange = () => {
      if (!reducedMotion.matches) {
        return;
      }

      activeAnimations.forEach((animation) => animation.cancel());
      activeAnimations.clear();
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('pointerup', handlePointerUp, true);
    document.addEventListener('pointercancel', handlePointerCancel, true);
    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('keyup', handleKeyUp, true);
    document.addEventListener('click', handleClick, true);
    reducedMotion.addEventListener('change', handleReducedMotionChange);

    return () => {
      disposed = true;
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('pointerup', handlePointerUp, true);
      document.removeEventListener('pointercancel', handlePointerCancel, true);
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('keyup', handleKeyUp, true);
      document.removeEventListener('click', handleClick, true);
      reducedMotion.removeEventListener('change', handleReducedMotionChange);
      activeAnimations.forEach((animation) => animation.cancel());
      activeAnimations.clear();
    };
  }, []);

  return null;
}
