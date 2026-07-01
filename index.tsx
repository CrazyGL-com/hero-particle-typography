import * as React from 'react';
import CrazyGLWrapper, {
	useContent,
	useHeroReady,
	type HeroComponentProps,
} from '@crazygl/core';
import metadata from './metadata.json';
import './style.css';

/* ─────────────────────────────────────────────────────────────────────────
   Particle Typography Atmosphere

   The background is a dusty 3D volume of thousands of single characters —
   abstract micro-typography, not readable sentences. Each character is one
   quad of a single instanced mesh; its glyph is picked from an offscreen
   ATLAS via a per-instance UV offset. Characters drift on curl noise, fade
   with depth (a fog → opacity/size falloff), and occasionally a cluster
   ALIGNS into a real word and dissolves.

   The pointer pulls nearby characters into a temporary RING / stream
   (attraction + tangential rotation within a radius). Dwelling over a
   region — or an idle timer — gathers nearby particles toward sampled
   target points of a word (rendered to a small canvas, dark pixels →
   targets, SHUFFLED before mapping) and overrides their glyph with the
   word's letters, so the word briefly forms, then releases to scatter.

   Words are kept AWAY from dead-centre so they never sit directly behind
   the main headline (the reveal anchor is offset toward the pointer, and
   the idle reveal cycles around the frame edges).

   reducedMotion / 'none' / inactive input → FREEZE a flattering frame
   (optionally with a word already formed) so the static poster reads.

   The Three.js scene lives in ParticleStage.tsx and is React.lazy'd so the
   rest of the gallery isn't penalised with the three.js bundle weight.
   ───────────────────────────────────────────────────────────────────────── */

const ParticleStage = React.lazy(() => import('./ParticleStage'));

function ParticleTypographyHero(props: HeroComponentProps) {
	const {
		rootRef,
		input,
		reducedMotion,
		count = 2200,
		charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
		glyphColor = '#e6e8ef',
		backgroundColor = '#07080d',
		glyphSize = 1.1,
		driftSpeed = 0.4,
		depthFog = 1.0,
		revealWords = 'CREATE,DESIGN,BUILD,IMAGINE',
		revealRadius = 0.8,
		revealStrength = 0.12,
		ringMode = true,
		transparent = false,
	} = props as any;

	const content = useContent(props as any);
	useHeroReady(props);

	const inputMode = input?.mode ?? 'pointer';
	const inputActive = !!input?.active;
	const inputX = typeof input?.x === 'number' ? input.x : 0.5;
	const inputY = typeof input?.y === 'number' ? input.y : 0.5;
	// Static => freeze a flattering frame with a word formed. Triggered by
	// reduced-motion, the static input mode, or simply no pointer yet.
	const isStatic = !!reducedMotion || inputMode === 'none' || !inputActive;

	const stageProps = {
		count: Math.round(count),
		charset,
		glyphColor,
		backgroundColor,
		glyphSize,
		driftSpeed,
		depthFog,
		revealWords,
		revealRadius,
		revealStrength,
		ringMode: !!ringMode,
		transparent: !!transparent,
		pointerX: inputX,
		pointerY: inputY,
		inputActive,
		isStatic,
		reducedMotion: !!reducedMotion,
		rootRef,
	};

	return (
		<>
			<crazygl-stage
				style={
					(transparent
						? { background: 'transparent' }
						: { background: backgroundColor }) as React.CSSProperties
				}
			>
				<React.Suspense fallback={null}>
					<ParticleStage {...(stageProps as any)} />
				</React.Suspense>
			</crazygl-stage>
			<crazygl-content>
				<div className="crazygl-ptype-copy">{content.node}</div>
			</crazygl-content>
		</>
	);
}

export default function ParticleTypography(props: any) {
	return <CrazyGLWrapper hero={ParticleTypographyHero} metadata={metadata as any} {...props} />;
}
export { metadata };
