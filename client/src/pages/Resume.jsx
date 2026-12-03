import { Link } from "react-router-dom";

export default function Resume() {
  return (
    <article className="pb-16 text-[#1c1917]">
      {/* 1. Centered Narrative Header */}
      <header className="text-center pt-2 mb-12">
        <p className="text-xs italic text-[#8c6d46] mb-2">
          Resumes are useless... I&apos;d rather tell you my story.
        </p>

        <a
          href="/resume.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-xs italic text-[#6b665f] underline decoration-stone-300 underline-offset-4 hover:text-[#8c6d46] hover:decoration-[#8c6d46] transition-colors"
        >
          Download PDF
        </a>

        <h1 className="text-3xl sm:text-[42px] font-normal tracking-tight text-[#1c1917] mt-7 mb-3">
          Kallol Mukherjee
        </h1>

        <p className="text-xs sm:text-sm italic text-[#1c1917]/80 max-w-md mx-auto leading-relaxed">
          I build robots, and try to get AI models to do more with less.
          <br />
          Currently a bachelor’s student at Gcect Kolkata, previously a backend
          engineer at Solacc and InAmigos.
        </p>

        {/* Inline Contact Links */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs italic text-[#6b665f]">
          <a
            href="mailto:kallol@kall0l.me"
            className="underline decoration-stone-300 underline-offset-4 hover:text-[#8c6d46] hover:decoration-[#8c6d46] transition-colors"
          >
            email
          </a>
          <span>·</span>
          <a
            href="https://kall0l.me"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-stone-300 underline-offset-4 hover:text-[#8c6d46] hover:decoration-[#8c6d46] transition-colors"
          >
            kall0l.me
          </a>
          <span>·</span>
          <a
            href="https://github.com/Kallol-JU"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-stone-300 underline-offset-4 hover:text-[#8c6d46] hover:decoration-[#8c6d46] transition-colors"
          >
            github
          </a>
          <span>·</span>
          <a
            href="https://x.com/KallolM69942175"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-stone-300 underline-offset-4 hover:text-[#8c6d46] hover:decoration-[#8c6d46] transition-colors"
          >
            @KallolM
          </a>
        </div>

        <div className="w-10 border-t border-[#8c6d46]/40 mx-auto mt-9" />
      </header>

      {/* 2. Opening Drop-Cap Reflection */}
      <section className="text-[15.5px] sm:text-[16.5px] leading-[1.85] text-[#1c1917]/90">
        <p>
          <span className="float-left font-serif text-5xl sm:text-[54px] leading-[0.82] pr-3 pt-1 text-[#8c6d46]">
            M
          </span>
          ost of what I build starts with a simple frustration: a tool that
          feels heavier than it needs to be, or a problem someone around me runs
          into every day. Whether I&apos;m designing an interface, wiring up a
          backend, or training a model, I like stripping away the noise until
          the underlying logic feels obvious and effortless to use.
        </p>
      </section>

      {/* 3. What I'm working on now */}
      <section className="mt-14">
        <div className="w-7 border-t border-[#8c6d46]/40 mb-3" />
        <h2 className="text-xl sm:text-[22px] italic font-normal text-[#8c6d46] mb-6">
          What I&apos;m working on now
        </h2>

        <div className="space-y-8 text-[15px] sm:text-[16px] leading-[1.82] text-[#1c1917]/90">
          <div>
            <h3 className="text-lg sm:text-xl font-normal text-[#1c1917] mb-1.5">
              Clinical machine learning &amp; model interpretability{" "}
              <span className="text-xs italic text-[#8c6d46]/75 ml-1.5">
                final-year research
              </span>
            </h3>
            <p>
              For my undergraduate thesis, I&apos;m studying how classical
              statistical models and gradient-boosted trees behave on small,
              high-stakes clinical datasets—comparing calibration, feature
              attribution, and reliability where a black-box prediction
              isn&apos;t good enough.
            </p>
          </div>

          <div>
            <h3 className="text-lg sm:text-xl font-normal text-[#1c1917] mb-1.5">
              Small, quiet utilities for everyday friction{" "}
              <span className="text-xs italic text-[#8c6d46]/75 ml-1.5">
                tinkering
              </span>
            </h3>
            <p>
              Alongside systems coursework and competitive programming, I spend
              weekends building lightweight browser tools—from Web Bluetooth
              utilities that revive discontinued hardware to real-time bilingual
              caption overlays for online lectures.
            </p>
          </div>
        </div>
      </section>

      {/* 4. Before this, building Solacc */}
      <section className="mt-14">
        <div className="w-7 border-t border-[#8c6d46]/40 mb-3" />
        <h2 className="text-xl sm:text-[22px] italic font-normal text-[#8c6d46] mb-5">
          Before this, building Solacc
        </h2>

        <p className="text-[15px] sm:text-[16px] leading-[1.82] text-[#1c1917]/90">
          I teamed up with a childhood friend to build{" "}
          <span className="text-[#1c1917] font-normal">Solacc</span>, a platform
          focused on mock online assessments and end-to-end interview
          preparation. We wanted to recreate the real pressure and pacing of
          technical hiring rounds so students could practice under realistic
          conditions and walk into interviews with clarity and confidence.
        </p>
      </section>

      {/* 5. Earlier, at InAmigos Foundation */}
      <section className="mt-14">
        <div className="w-7 border-t border-[#8c6d46]/40 mb-3" />
        <h2 className="text-xl sm:text-[22px] italic font-normal text-[#8c6d46] mb-5">
          Earlier, at InAmigos Foundation
        </h2>

        <p className="text-[15px] sm:text-[16px] leading-[1.82] text-[#1c1917]/90">
          At InAmigos Foundation, I worked on building responsive React
          interfaces and integrating the Gemini API to generate personalized
          recommendations for visitors. A big part of the work was observing how
          real users moved through the site, instrumenting lightweight
          interaction tracking, and smoothing out subtle frontend rough edges so
          the experience felt cohesive across devices.
        </p>
      </section>

      {/* 5. Things I've built */}
      <section className="mt-14">
        <div className="w-7 border-t border-[#8c6d46]/40 mb-3" />
        <h2 className="text-xl sm:text-[22px] italic font-normal text-[#8c6d46] mb-4">
          Things I&apos;ve built
        </h2>

        <p className="text-[15px] sm:text-[16px] leading-[1.82] text-[#1c1917]/90 mb-8">
          Outside coursework I tend to build whenever a problem feels personal
          or an interaction could be simpler.
        </p>

        <div className="space-y-8 text-[15px] sm:text-[16px] leading-[1.82] text-[#1c1917]/90">
          <div>
            <h3 className="text-lg sm:text-xl font-normal text-[#1c1917] mb-1">
              <Link
                to="/projects/prepgate"
                className="underline decoration-stone-300 underline-offset-4 hover:text-[#8c6d46] hover:decoration-[#8c6d46] transition-colors"
              >
                PrepGate
              </Link>
            </h3>
            <p>
              A distraction-free GATE CSE mock test environment built to feel
              familiar, fast, and accessible without paywalls—complete with
              previous-year papers, timed full-length tests, and a faithful
              scientific virtual calculator.
            </p>
          </div>

          <div>
            <h3 className="text-lg sm:text-xl font-normal text-[#1c1917] mb-1">
              <Link
                to="/projects/puja-map"
                className="underline decoration-stone-300 underline-offset-4 hover:text-[#8c6d46] hover:decoration-[#8c6d46] transition-colors"
              >
                Puja-Map
              </Link>
            </h3>
            <p>
              Standard maps struggle with temporary local landmarks during
              Kolkata&apos;s Durga Puja. I mapped 33 venues around Kalighat and
              built a custom Mapbox navigator with live GPS tracking and
              automatic off-route recalculation that helped over a thousand
              visitors find their way.
            </p>
          </div>

          <div>
            <h3 className="text-lg sm:text-xl font-normal text-[#1c1917] mb-1">
              <Link
                to="/projects/weather-gpt"
                className="underline decoration-stone-300 underline-offset-4 hover:text-[#8c6d46] hover:decoration-[#8c6d46] transition-colors"
              >
                WeatherGPT
              </Link>
            </h3>
            <p>
              An AI weather companion that pairs live meteorological data and
              interactive maps with plain-language forecasts and automated SMS
              alerts when severe weather approaches.
            </p>
          </div>

          <div>
            <h3 className="text-lg sm:text-xl font-normal text-[#1c1917] mb-1">
              <Link
                to="/projects/doctor-strange-portal"
                className="underline decoration-stone-300 underline-offset-4 hover:text-[#8c6d46] hover:decoration-[#8c6d46] transition-colors"
              >
                Dr. Strange&apos;s superpowers
              </Link>
            </h3>
            <p>
              A real-time computer vision experiment using OpenCV and MediaPipe
              that tracks hand landmarks through a webcam and renders glowing
              geometric runes and portals in mid-air.
            </p>
          </div>
        </div>
      </section>

      {/* 6. The thread through all of it */}
      <section className="mt-14">
        <div className="w-7 border-t border-[#8c6d46]/40 mb-3" />
        <h2 className="text-xl sm:text-[22px] italic font-normal text-[#8c6d46] mb-5">
          The thread through all of it
        </h2>

        <div className="space-y-5 text-[15px] sm:text-[16px] leading-[1.82] text-[#1c1917]/90">
          <p>
            Looking back, everything I&apos;ve enjoyed building comes down to
            understanding systems from first principles and turning them into
            tools people genuinely want to use. Whether it&apos;s a
            line-following robot, a competitive programming solution, or a web
            app built for a friend or family member, the best part is seeing
            something quiet and well-crafted work reliably in the real world.
          </p>

          <p>
            If any of that overlaps with what you&apos;re working on,{" "}
            <a
              href="mailto:kallol@kall0l.me"
              className="underline decoration-stone-300 underline-offset-4 text-[#1c1917] hover:text-[#8c6d46] hover:decoration-[#8c6d46] transition-colors"
            >
              say hi
            </a>
            .
          </p>
        </div>
      </section>
    </article>
  );
}
