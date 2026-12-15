<!--
  Desktop landing page (Persuade). main.ts shows it instead of the app on windows wider than 768px.
  THESIS: the product is a pocket for vouchers, so the page shows one: the real app in a phone,
  tucked in the bear's blue pocket with vouchers poking out. Refuses the icon-card feature grid.
  OWN-WORLD: the logo's world. Light-blue sky band, ink outlines, chunky rounded shapes, action
  blue pocket and buttons, yellow vouchers. System type, heavy and tight. Always light.
  STORY: what it is (hero), how (three steps), the family case, the privacy promise, how to install.
  FIRST VIEWPORT: left, bear + name, the tagline at display size, one line of proof, the action-blue
  "Get it on your iPhone" button; right, the phone in the pocket, vouchers rising out of it once.
-->
<script lang="ts">
  import listShot from '../assets/screenshot-list.png';
  import qrShot from '../assets/screenshot-qr.png';
  import pastShot from '../assets/screenshot-past.png';
  import frame from './landing/phone-frame.svg';
  import heroBack from './landing/hero-back.svg';
  import heroPocket from './landing/hero-pocket.svg';
  import stepShot from './landing/step-screenshot.svg';
  import stepCrop from './landing/step-crop.svg';
  import stepGate from './landing/step-gate.svg';
  import lock from './landing/lock.svg';

  const steps = [
    { art: stepShot, title: 'Screenshot your voucher', text: "Open the booking in the app or email it came from, and take a screenshot of the voucher." },
    { art: stepCrop, title: 'Crop to the QR', text: 'Add a booking, pick the screenshot and crop it to the code. Only the crop is kept.' },
    { art: stepGate, title: 'Show it at the gate', text: "Today's bookings sit at the top. One tap shows the QR full screen on white, with no signal." },
  ];
</script>

{#snippet phone(src: string, alt: string, ground: string)}
  <div class="phone" style:--ground={ground}>
    <img class="screen" {src} {alt} width="390" height="844" />
    <img class="frame" src={frame} alt="" width="440" height="890" />
  </div>
{/snippet}

<div class="landing">
  <header class="hero">
    <div class="wrap hero-grid">
      <div class="hero-copy">
        <p class="brand"><img src="/favicon.svg" alt="" width="56" height="56" />Travocket</p>
        <h1>Every booking's vouchers, offline on your iPhone.</h1>
        <p class="lede">
          Bus passes, park tickets and tours each hide their QR in a different app or email. Travocket keeps
          them in one list by date, so the right code is on screen in a tap at the gate.
        </p>
        <div class="actions">
          <a class="button" href="#get">Get it on your iPhone</a>
          <a class="quiet" href="#how">How it works</a>
        </div>
        <p class="small">Free and open source. No account, works offline.</p>
      </div>
      <div class="hero-art">
        <img class="art back" src={heroBack} alt="" />
        <div class="hero-phone">
          {@render phone(listShot, 'The Travocket bookings list for a December 2026 trip, with search and Upcoming and Past tabs: two bookings valid today, one marked Next up, then tomorrow and later dates', '#f2f9fe')}
        </div>
        <img class="art" src={heroPocket} alt="" />
      </div>
    </div>
  </header>

  <main>
    <section id="how" class="wrap how" aria-labelledby="how-title">
      <h2 id="how-title">How it works</h2>
      <ol class="steps">
        {#each steps as step, i (step.title)}
          <li>
            <img src={step.art} alt="" width="240" height="210" />
            <h3><span class="n" aria-hidden="true">{i + 1}</span>{step.title}</h3>
            <p>{step.text}</p>
          </li>
        {/each}
      </ol>
    </section>

    <section class="family" aria-labelledby="family-title">
      <div class="wrap family-grid">
        <div class="family-phone">
          {@render phone(qrShot, 'A voucher QR full screen on white, labelled Adult, with an Open voucher link button and Adult and Child voucher buttons', '#ffffff')}
        </div>
        <div class="family-copy">
          <h2 id="family-title">One booking, the whole family.</h2>
          <p class="lede">
            A family pass often comes as one voucher per person. Keep them together in one booking and swipe
            between them at the gate.
          </p>
          <dl>
            <div><dt>A voucher for each person</dt><dd>Add as many as the booking has. A counter shows which one is up.</dd></div>
            <div><dt>Labels you can read at a glance</dt><dd>Adult, Child or your own names. Quick-pick labels save typing, and a tap jumps straight to that voucher.</dd></div>
            <div><dt>Its own link, one tap away</dt><dd>If a voucher came with a link, “Open voucher link ↗” sits under its code.</dd></div>
          </dl>
        </div>
      </div>
    </section>

    <section class="wrap done" aria-labelledby="done-title">
      <div class="done-grid">
        <div>
          <h2 id="done-title">Know what you've already used.</h2>
          <p class="lede">
            Once a booking's time is up, Travocket asks if you used it. Mark it used, cancelled or rebooked
            and it moves to Past, so Upcoming only shows what's still ahead.
          </p>
          <dl>
            <div><dt>Upcoming and Past</dt><dd>Two tabs at the top, plus search, so any booking is a few taps away.</dd></div>
            <div><dt>Swipe for the rest</dt><dd>Swipe a booking left to mark it used, edit it or delete it.</dd></div>
            <div><dt>Every trip in its place</dt><dd>Tap the trip name to see all your trips with their dates. Swipe a trip to rename or delete it.</dd></div>
          </dl>
        </div>
        <div class="done-phone">
          {@render phone(pastShot, 'The Past tab of a December 2026 trip: a cancelled booking struck through, one marked Used, and one whose time is up asking Used it?', '#f2f9fe')}
        </div>
      </div>
    </section>

    <section class="privacy" aria-labelledby="privacy-title">
      <div class="wrap privacy-grid">
        <img src={lock} alt="" width="200" height="210" />
        <div>
          <h2 id="privacy-title">Everything stays on your phone.</h2>
          <p class="promise">No account, no upload, no tracking.</p>
          <p>Vouchers are saved in your iPhone's own storage and open offline. There's no server to send them to.</p>
        </div>
      </div>
    </section>

    <section id="get" class="wrap get" aria-labelledby="get-title">
      <div class="get-panel">
        <figure class="qr">
          <img src="/landing-qr.svg" alt="QR code for travocket.pages.dev" width="220" height="220" />
          <figcaption>travocket.pages.dev</figcaption>
        </figure>
        <div>
          <h2 id="get-title">Get it on your iPhone</h2>
          <ol class="install">
            <li><strong>Open in Safari</strong><span>Point the iPhone camera at the code and open the link in Safari.</span></li>
            <li><strong>Share</strong><span>Tap the Share button in Safari's toolbar.</span></li>
            <li><strong>Add to Home Screen</strong><span>Then tap Add. Travocket opens from its icon, offline.</span></li>
          </ol>
          <p class="note">Made for iPhone. Narrow this window to try the app here.</p>
        </div>
      </div>
    </section>
  </main>

  <footer class="wrap foot">
    <p class="brand small-brand"><img src="/favicon.svg" alt="" width="32" height="32" />Travocket</p>
    <p>
      <a href="https://github.com/junrillg/travocket" target="_blank" rel="noopener noreferrer">Source on GitHub</a>
      <span aria-hidden="true">·</span> MIT licence
    </p>
  </footer>
</div>

<style>
  /* The landing is always light: fixed brand values, not the app's light-dark() tokens.
     Sky #8fd3f4 is decoration only (fields, art), never text. */
  .landing {
    --ink: #0b2540;
    --ink-soft: #3a5068; /* 8.2:1 on ground, 6.0:1 on sky */
    --ground: #f2f9fe;
    --sky: #8fd3f4;
    --action: #0369a1; /* white on it 5.9:1 */
    --action-press: #02507c;
    color-scheme: light;
    min-height: 100dvh;
    background: var(--ground);
    color: var(--ink);
    font-size: 1.125rem;
    overflow-x: clip;
  }
  .wrap {
    width: min(100% - 2 * clamp(1.5rem, 5vw, 4rem), 72rem);
    margin-inline: auto;
  }
  h2, h3 {
    letter-spacing: -0.03em;
  }
  /* Fixed ink ring: the global one uses the themed accent, ~2:1 here on a dark-theme device. */
  .landing :focus-visible {
    outline: 3px solid transparent; /* real outline in forced-colors mode */
    border-radius: 4px;
    box-shadow: 0 0 0 3px var(--ink);
  }
  .privacy :focus-visible {
    box-shadow: 0 0 0 3px #fff;
  }
  h2 {
    font-size: clamp(2rem, 1rem + 2vw, 3rem);
    font-weight: 800;
  }
  .lede {
    font-size: clamp(1.1875rem, 0.9rem + 0.5vw, 1.375rem);
    color: var(--ink-soft);
    max-width: 34em;
  }
  a {
    color: var(--action);
  }

  /* ---- Hero: the logo's sky ground --------------------------------------- */
  .hero {
    background: var(--sky);
    padding-block: clamp(2.5rem, 5vw, 4.5rem) 0;
    border-bottom: 7px solid var(--ink);
  }
  .hero-grid {
    display: grid;
    grid-template-columns: 1.05fr 1fr;
    gap: clamp(1.5rem, 4vw, 4rem);
    align-items: center;
  }
  .hero-copy {
    padding-bottom: clamp(2.5rem, 5vw, 4.5rem);
  }
  .hero .lede,
  .hero .small {
    color: var(--ink); /* sky ground: full ink, 9.6:1 */
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    font-size: 1.5rem;
    font-weight: 800;
    letter-spacing: -0.02em;
  }
  .brand img {
    border-radius: 14px;
    box-shadow: 0 0 0 4px var(--ink);
  }
  h1 {
    margin-top: clamp(1.5rem, 3vw, 2.5rem);
    font-size: clamp(2.75rem, 1rem + 3.6vw, 4.5rem);
    font-weight: 800;
    line-height: 1.02;
    letter-spacing: -0.04em;
  }
  .hero .lede {
    margin-top: 1.5rem;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1rem 1.75rem;
    margin-top: 2rem;
  }
  .button {
    display: inline-flex;
    align-items: center;
    min-height: 3.5rem;
    padding: 0 1.75rem;
    border: 3px solid var(--ink);
    border-radius: 999px;
    background: var(--action);
    color: #fff;
    font-weight: 700;
    text-decoration: none;
    box-shadow: 0 4px 0 -1px var(--ink), 0 10px 24px rgb(11 37 64 / 0.18);
    transition: background-color 180ms var(--ease-out), translate 180ms var(--ease-out), box-shadow 180ms var(--ease-out);
  }
  .button:hover {
    background: var(--action-press);
  }
  .button:active {
    translate: 0 3px;
    box-shadow: 0 1px 0 -1px var(--ink), 0 4px 10px rgb(11 37 64 / 0.18);
  }
  /* Beats the base, :hover and :active shadows and the generic ring while focused. */
  .landing .button:focus-visible,
  .landing .button:focus-visible:hover,
  .landing .button:focus-visible:active {
    border-radius: 999px;
    box-shadow: 0 0 0 4px #fff, 0 0 0 7px var(--ink);
  }
  .quiet {
    color: var(--ink);
    font-weight: 700;
    text-decoration-thickness: 2px;
  }
  .small {
    margin-top: 1.25rem;
    font-size: 1rem;
  }

  .hero-art {
    position: relative;
    align-self: end;
    width: min(100%, 32rem);
    aspect-ratio: 560 / 660;
    justify-self: center;
    margin-bottom: -7px; /* the pocket sits on the band's ink line */
  }
  .art {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .hero-phone {
    position: absolute;
    left: 23.2%;
    top: 4%;
    width: 53.6%;
  }

  /* Phone: the screenshot under an original SVG frame whose screen is a hole. */
  .phone {
    position: relative;
    aspect-ratio: 440 / 890;
    filter: drop-shadow(0 18px 28px rgb(11 37 64 / 0.22));
  }
  .phone img {
    position: absolute;
  }
  .screen {
    left: 5.68%;
    top: 2.58%;
    width: 88.64%;
    height: 94.83%;
    border-radius: 13.8% / 6.4%;
    background: var(--ground);
    object-fit: cover;
  }
  .frame {
    inset: 0;
    width: 100%;
    height: 100%;
  }

  /* The one authored moment: vouchers rise out of the pocket, like the app's own intro. */
  @media (prefers-reduced-motion: no-preference) {
    .back {
      animation: rise 900ms var(--ease-out) 150ms both;
    }
    .hero-phone {
      animation: rise 900ms var(--ease-out) both;
    }
  }
  @keyframes rise {
    from {
      translate: 0 6%;
    }
  }

  /* ---- How it works: a route, not cards ----------------------------------- */
  .how {
    padding-block: clamp(4rem, 8vw, 7rem) clamp(3rem, 6vw, 5rem);
  }
  .steps {
    position: relative;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: clamp(1.5rem, 4vw, 3.5rem);
    margin: clamp(2rem, 4vw, 3.5rem) 0 0;
    padding: 0;
    list-style: none;
  }
  /* the dotted trail joining the three pictures */
  .steps::before {
    content: '';
    position: absolute;
    top: 5.5rem;
    left: 16%;
    right: 16%;
    border-top: 5px dotted var(--sky);
  }
  .steps li {
    position: relative;
  }
  .steps img {
    position: relative;
    width: min(100%, 15rem);
    height: auto;
    margin-inline: auto;
    padding: 0.5rem;
    background: var(--ground);
  }
  .steps h3 {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-top: 1.25rem;
    font-size: clamp(1.1875rem, 0.55rem + 1.05vw, 1.5rem);
    font-weight: 800;
  }
  .n {
    display: inline-grid;
    place-items: center;
    flex: none;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 50%;
    background: var(--ink);
    color: #fff;
    font-size: 1.0625rem;
    letter-spacing: 0;
  }
  .steps p {
    margin-top: 0.625rem;
    color: var(--ink-soft);
  }

  /* ---- One booking, the whole family -------------------------------------- */
  .family {
    padding-block: clamp(3rem, 6vw, 5rem);
    background: #fff;
    border-block: 3px solid var(--ink);
  }
  .family-grid {
    display: grid;
    grid-template-columns: minmax(14rem, 0.7fr) 1fr;
    gap: clamp(2rem, 6vw, 6rem);
    align-items: center;
  }
  .family-phone {
    position: relative;
    width: min(100%, 20rem);
    justify-self: center;
  }
  /* a sky disc behind the phone, so it doesn't float on white */
  .family-phone::before {
    content: '';
    position: absolute;
    inset: 50% -14% auto;
    translate: 0 -50%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--sky);
    border: 5px solid var(--ink);
  }
  .family-copy .lede {
    margin-top: 1.25rem;
  }
  dl {
    display: grid;
    gap: 1.5rem;
    margin: 2.25rem 0 0;
  }
  dl div {
    padding-top: 1.25rem;
    border-top: 2px solid #d5e7f3;
  }
  dt {
    font-size: 1.25rem;
    font-weight: 800;
    letter-spacing: -0.02em;
  }
  dd {
    margin: 0.375rem 0 0;
    color: var(--ink-soft);
    max-width: 34em;
  }

  /* ---- Know what you've used: copy left, phone right, on the page ground ---- */
  .done {
    padding-block: clamp(4rem, 8vw, 7rem);
  }
  .done-grid {
    display: grid;
    grid-template-columns: 1fr minmax(14rem, 0.7fr);
    gap: clamp(2rem, 6vw, 6rem);
    align-items: center;
  }
  .done .lede {
    margin-top: 1.25rem;
  }
  .done-phone {
    width: min(100%, 20rem);
    justify-self: center;
  }

  /* ---- Privacy: the ink band ---------------------------------------------- */
  .privacy {
    background: var(--ink);
    color: #fff;
    padding-block: clamp(3.5rem, 7vw, 6rem);
  }
  .privacy-grid {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: clamp(2rem, 5vw, 4.5rem);
    align-items: center;
  }
  .privacy-grid img {
    width: clamp(9rem, 14vw, 12rem);
    height: auto;
  }
  .promise {
    margin-top: 0.75rem;
    font-size: clamp(1.5rem, 1rem + 1.2vw, 2.25rem);
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #fff;
  }
  .privacy p:last-child {
    margin-top: 1rem;
    max-width: 38em;
    color: #d6e4f0; /* 12:1 on ink */
  }

  /* ---- Get it on your iPhone ---------------------------------------------- */
  .get {
    padding-block: clamp(4rem, 8vw, 7rem);
  }
  .get-panel {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: clamp(2rem, 5vw, 4.5rem);
    align-items: center;
    padding: clamp(2rem, 4vw, 3.5rem);
    border: 4px solid var(--ink);
    border-radius: 36px;
    background: var(--sky);
    box-shadow: 0 16px 40px rgb(11 37 64 / 0.14);
  }
  .qr {
    margin: 0;
    padding: 1.25rem 1.25rem 1rem;
    border: 4px solid var(--ink);
    border-radius: 24px;
    background: #fff;
    text-align: center;
  }
  .qr img {
    width: clamp(10rem, 16vw, 13.75rem);
    height: auto;
    image-rendering: pixelated;
  }
  .qr figcaption {
    margin-top: 0.5rem;
    font-weight: 700;
    font-size: 1rem;
  }
  .install {
    display: grid;
    gap: 1rem;
    margin: 1.75rem 0 0;
    padding: 0;
    list-style: none;
    counter-reset: step;
  }
  .install li {
    display: grid;
    grid-template-columns: 2.25rem 1fr;
    column-gap: 1rem;
    counter-increment: step;
  }
  .install li::before {
    content: counter(step);
    grid-row: span 2;
    display: grid;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 50%;
    background: var(--ink);
    color: #fff;
    font-weight: 700;
    font-size: 1.0625rem;
  }
  .install strong {
    font-size: 1.25rem;
    line-height: 2.25rem;
  }
  .install span {
    color: var(--ink);
  }
  .note {
    margin-top: 1.75rem;
    padding-top: 1.25rem;
    border-top: 2px solid rgb(11 37 64 / 0.25);
    font-weight: 700;
  }

  /* ---- Footer ------------------------------------------------------------- */
  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding-block: 2rem 3rem;
    border-top: 2px solid #d5e7f3;
    font-size: 1rem;
    color: var(--ink-soft);
  }
  .small-brand {
    font-size: 1.125rem;
    color: var(--ink);
  }
  .small-brand img {
    border-radius: 8px;
    box-shadow: none;
  }
  .foot a {
    font-weight: 700;
  }

  @media (max-width: 1000px) {
    .privacy-grid img {
      width: 8rem;
    }
  }
</style>
