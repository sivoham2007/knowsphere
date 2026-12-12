import { AuthViewMode } from '../../types';
import { LandingNavbar } from './LandingNavbar';
import { LandingHero } from './LandingHero';
import { HowItWorksSection } from './HowItWorksSection';
import { FeaturesBentoSection } from './FeaturesBentoSection';
import { InteractiveGraphDemoSection } from './InteractiveGraphDemoSection';
import { TechStackAndCtaSection } from './TechStackAndCtaSection';
import { LandingFooter } from './LandingFooter';

export function LandingPage({
  onGetStarted,
}: {
  onGetStarted: (mode?: AuthViewMode) => void;
}) {
  return (
    <div className="min-h-screen bg-[#050816] text-slate-100 relative overflow-x-hidden">
      {/* Ambient Radial Aura Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 72% 16%, rgba(56, 189, 248, 0.14) 0%, rgba(99, 102, 241, 0.11) 28%, transparent 56%), radial-gradient(circle at 14% 48%, rgba(139, 92, 246, 0.12) 0%, transparent 48%), radial-gradient(circle at 82% 84%, rgba(37, 99, 235, 0.13) 0%, transparent 48%)',
        }}
      />

      {/* Subtle architectural perspective grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(56,189,248,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.5) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
        }}
      />

      <div className="relative z-10 flex flex-col min-h-screen">
        <LandingNavbar onGetStarted={onGetStarted} />
        <main className="flex-1">
          <LandingHero onGetStarted={onGetStarted} />
          <HowItWorksSection />
          <FeaturesBentoSection />
          <InteractiveGraphDemoSection onGetStarted={onGetStarted} />
          <TechStackAndCtaSection onGetStarted={onGetStarted} />
        </main>
        <LandingFooter onGetStarted={onGetStarted} />
      </div>
    </div>
  );
}
