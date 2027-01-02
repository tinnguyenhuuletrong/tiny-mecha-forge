import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import { type ReactNode, useEffect, useRef, useState } from "react";
import styles from "./index.module.css";

/** One of the films in docs/assets, made by `bun run film`. Stands still for people who asked for less motion. */
function Film({ name, label }: { name: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ref.current?.pause();
      if (ref.current) ref.current.controls = true;
    }
  }, []);
  return (
    <video
      ref={ref}
      className={styles.film}
      src={useBaseUrl(`/${name}.mp4`)}
      poster={useBaseUrl(`/${name}.jpg`)}
      width={1280}
      height={720}
      autoPlay
      muted
      loop
      playsInline
      aria-label={label}
    />
  );
}

function Copy({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  return (
    <div className={styles.command}>
      <code>{text}</code>
      <button type="button" onClick={copy}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function Feature(p: { title: string; to: string; link: string; film: string; label: string; children: ReactNode }) {
  return (
    <section className={styles.feature}>
      <Film name={p.film} label={p.label} />
      <div>
        <h2>{p.title}</h2>
        <p>{p.children}</p>
        <Link to={p.to}>{p.link}</Link>
      </div>
    </section>
  );
}

const LOOP = `
              "a lighthouse that turns into a boat"
                               |
                               v
                       +---------------+
          +----------->|   THE MODEL   |
          |            +-------+-------+
          |                    |  writes TypeScript
          |                    v
          |      +-------------+-------------+
          |      |  check      0.1 s         |  "no bone called haed"
          |      |  inspect    0.4 s         |  "cuts 4u into the chest,
          |      |                           |   move it toward +y"
          |      |  shot       3 s           |  a picture, to look at
          |      +-------------+-------------+
          |                    |
          +------ fix it ------+---- good ---->  robot.glb
`.slice(1, -1);

const TRIALS = [
  ["Medium", "3.3 min", "A jewel beetle. Clean and rich."],
  ["Large", "5.8 min", "A cello player. Clean and rich."],
  ["Small", "3.5 min", "Clean, but plain."],
  ["Small, after we fixed the harness", "4.8 min", "Clean, and a clear shape. Still the plainest."],
];

export default function Home(): ReactNode {
  const { organizationName, projectName, tagline } = useDocusaurusContext().siteConfig,
    play = useBaseUrl("/play/index.html"),
    arena = useBaseUrl("/arena/index.html"),
    prompt = `Clone https://github.com/${organizationName}/${projectName} and go into the folder. Read README.md and follow the part for AI agents. Install what it needs. Then make me a new robot: a lighthouse that turns into a boat.`;
  return (
    <Layout description={tagline}>
      <main className={styles.page}>
        <header className={styles.hero}>
          <Film name="one-skeleton" label="Nine different robots take turns in the same run, without missing a step" />
          <div className={styles.heroText}>
            <h1>Small robots, written by an AI</h1>
            <div>
              <p>
                You bring the idea, your AI agent writes the TypeScript. The forge gives it a body that already moves, a ruler and a pair of eyes. Out
                comes a robot that walks, fights, breaks apart and turns into a ship or a tank.
              </p>
              <div className={styles.buttons}>
                <Link className="button button--primary button--lg" to="/docs/guides/make-with-ai">
                  Tell your AI
                </Link>
                <a className="button button--outline button--secondary button--lg" href={play}>
                  Play with the robots
                </a>
              </div>
            </div>
          </div>
        </header>

        <section className={styles.loop}>
          <div>
            <h2>What is around the model matters</h2>
            <p>
              An AI that makes 3D models works blind. So we do not ask for a better model. We build a better <strong>harness</strong>: a small
              language it knows, a shared body, checks that say what to do, and pictures it must look at.
            </p>
            <Link to="/docs/how-it-works/harness">The six rules we learned</Link>
          </div>
          <pre aria-label="The loop: the model writes TypeScript, three tools answer, it fixes, until the robot is good">{LOOP}</pre>
        </section>

        <section className={styles.arena}>
          <a href={arena} aria-label="Play in the arena">
            <Film
              name="arena"
              label="Robots fight between walls: a laser ends at a wall, an explosion rolls along it, a black hole pulls, armour breaks off"
            />
          </a>
          <div>
            <h2>Effects that know where they are</h2>
            <p>
              Sparks bounce off walls. Smoke goes round a robot. A laser stops at what it hits, and burns it. Your agent writes such an effect in one
              file, and the export takes it along with the robot. Be any of our robots, change into a tank or a ship, and break the others to pieces.
              On WebGPU a hundred thousand sparks fly, and an older phone plays a simpler version of the same file.
            </p>
            <div className={styles.buttons}>
              <a className="button button--primary button--lg" href={arena}>
                Play in the arena
              </a>
              <Link className="button button--outline button--secondary button--lg" to="/docs/reference/effect-experiments">
                How it works
              </Link>
            </div>
          </div>
        </section>

        <Feature
          title="Everything breaks, everything swaps"
          film="break-and-refit"
          label="A falcon robot loses all its armour, then comes back with the shoulders and legs of a castle"
          to="/docs/getting-started/concepts"
          link="Regions, slots and sizes"
        >
          Armour comes in ten pieces. Weapons, shields and rockets plug into slots, in three sizes. A gun made for the falcon fits the castle too, and
          any robot made later.
        </Feature>
        <Feature
          title="A robot folds into a ship or a tank"
          film="transform"
          label="A lighthouse robot folds into a boat, a tortoise robot folds into a tank"
          to="/docs/guides/transform"
          link="The five beats"
        >
          First the weapon hides. Then a leap, then part after part of the body turns on its own joint. Last, the cannon and the tracks come out with
          a snap. They have slots of their own, so you can swap them.
        </Feature>
        <Feature
          title="He fights with what he carries"
          film="moves"
          label="Robots show their moves one by one: a cut, a stab, a burst of shots, a dodge, a ship that fires left and right, a tank that rams"
          to="/docs/guides/moves"
          link="All the moves"
        >
          A sword brings a cut, a stab and a chop. A gun brings shots. Each move tells your game when it hurts, how far it reaches and which barrel
          fires, so a game AI can use it at once.
        </Feature>
        <Feature
          title="Big weapons take two hands"
          film="two-hands"
          label="A scythe, an oar, a gun made from a bassoon, a greatsword and a gatling gun, each held in two hands"
          to="/docs/guides/make-a-weapon"
          link="Make a weapon"
        >
          Say where the second fist closes. The moves carry the weapon, and both arms find their way to it.
        </Feature>

        <section className={styles.trial}>
          <h2>Does it work? We read the logs</h2>
          <p>Three AI models that had never seen the project got the same job. One run each, so this is a hint, not a proof.</p>
          <table>
            <thead>
              <tr>
                <th>Model</th>
                <th>Time</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {TRIALS.map((row) => (
                <tr key={row[0]}>
                  {row.map((c) => (
                    <td key={c}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <Link to="/docs/how-it-works/trials">What went wrong, and what we changed</Link>
        </section>

        <section className={styles.start}>
          <h2>Tell your AI</h2>
          <p>
            Paste this into an agent that can run commands and open pictures: Claude Code, Codex, Gemini CLI, Cursor. Change the end to your idea.{" "}
            <Link to="/docs/guides/make-with-ai">What to say next</Link>
          </p>
          <Copy text={prompt} />
        </section>
      </main>
    </Layout>
  );
}
