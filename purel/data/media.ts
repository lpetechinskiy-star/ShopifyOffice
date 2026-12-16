/**
 * Lifestyle imagery and the demo video. All current files are concept
 * renders created for this site (see public/images/CREDITS.md). Replace them
 * with real product photography and footage before launch — keep the same
 * file names, or update the imports here.
 */
import heroDesktop from "@/public/images/hero/hero-desktop.jpg";
import heroWide from "@/public/images/hero/hero-wide.jpg";
import anatomyImg from "@/public/images/anatomy/robot-white.webp";
import heroMobile from "@/public/images/hero/hero-mobile.jpg";
import beforeImg from "@/public/images/scenes/glass-before.jpg";
import afterImg from "@/public/images/scenes/glass-after.jpg";
import step1 from "@/public/images/steps/step-1-position.jpg";
import step2 from "@/public/images/steps/step-2-start.jpg";
import step3 from "@/public/images/steps/step-3-clean.jpg";
import ctaImg from "@/public/images/scenes/final-cta.jpg";
import videoPoster from "@/public/videos/purel-concept-poster.jpg";

export const media = {
  hero: {
    wide: heroWide,
    desktop: heroDesktop,
    mobile: heroMobile,
    alt: "PUREL window cleaning robot working on a tall living-room window on a bright day (concept render)",
  },
  beforeAfter: {
    before: beforeImg,
    after: afterImg,
    beforeAlt: "Large living-room window with dust and water spots on the glass (illustration)",
    afterAlt: "The same window with clear glass (illustration)",
  },
  steps: {
    position: { src: step1, alt: "PUREL placed near the top corner of a window pane, safety tether attached (concept render)" },
    start: { src: step2, alt: "Close-up of the PUREL control ring on the glass (concept render)" },
    clean: { src: step3, alt: "PUREL midway through a cleaning cycle, a clear path behind it (concept render)" },
  },
  anatomy: {
    src: anatomyImg,
    alt: "PUREL in Cloud White, three-quarter view on a dark background (concept render)",
  },
  /** Frames of the scroll animation, relative to the home page. */
  story: {
    frameCount: 83,
    frame: (i: number) => `images/story/f${String(i).padStart(3, "0")}.webp`,
    width: 960,
    height: 540,
  },
  cta: { src: ctaImg, alt: "PUREL on a sunlit window overlooking a garden (concept render)" },
  video: {
    src: "/videos/purel-concept.mp4",
    poster: videoPoster,
    title: "PUREL cleaning cycle — concept animation",
    /** Shown under the player. Update when real product footage replaces the animation. */
    caption: "Concept animation of a cleaning cycle. Not footage of a production unit.",
    isConcept: true,
  },
};
