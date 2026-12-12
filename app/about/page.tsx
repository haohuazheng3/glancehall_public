import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/DocPage";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: `${SITE.name} shows what AI models actually build, side by side and unedited, instead of ranking them with a score.`,
  alternates: { canonical: "/about" },
};

export default function About() {
  return (
    <DocPage eyebrow="About" title={`Why ${SITE.name} exists`} intro="Because choosing a model by a number you can't see behind is a strange way to choose a tool you'll look at all day.">
      <p>
        <strong>{SITE.name} is an independent comparison site that gives AI coding models the same prompt, lets each build once, and
        shows the unedited results side by side, recorded and playable, for developers and builders choosing a model or coding
        agent by what it makes.</strong>
      </p>
      <h2>Key facts</h2>
      <div className="table-wrap">
        <table>
          <tbody>
            <tr>
              <th scope="row">What it is</th>
              <td>A visual comparison of AI coding models: identical briefs, one attempt each, no edits, no scores</td>
            </tr>
            <tr>
              <th scope="row">Founded</th>
              <td>{SITE.foundedYear}</td>
            </tr>
            <tr>
              <th scope="row">Round 01</th>
              <td>October 2026: Claude Opus 5.5, Claude Fable 5.1, GPT-6 Astra and GPT-6.1 Sol on 8 briefs, 32 builds</td>
            </tr>
            <tr>
              <th scope="row">Round 02</th>
              <td>December 2026: GPT-6.3 Astra and GPT-6.2 Sol on the same 8 briefs, 16 builds; Claude Fable 5.2 joins when its runs finish</td>
            </tr>
            <tr>
              <th scope="row">Agents used</th>
              <td>Claude Code (Anthropic) and Codex CLI (OpenAI), each at its highest reasoning setting</td>
            </tr>
            <tr>
              <th scope="row">Open data</th>
              <td>
                <a href="/data/glancehall-build-ledger.csv">GlanceHall Build Ledger</a>: time, tokens, cost, size and errors for every build (CC BY 4.0)
              </td>
            </tr>
            <tr>
              <th scope="row">Funding</th>
              <td>Independent; no money from model vendors</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h2>Why we built it</h2>
      <p>
        Every week a new model tops a leaderboard. The scores are real, but they answer a question most developers aren&apos;t
        asking. When you pick between Claude and GPT for your next project, you want to know what each one will{" "}
        <em>make</em>: whether its landing page looks designed or assembled, whether its dashboard handles the edge cases,
        whether its game is fun or merely complete.
      </p>
      <p>
        {SITE.name} answers that the only honest way we know: give every model the same brief, let it work once, change
        nothing, and put the results next to each other. Then get out of the way.
      </p>
      <h2>What we promise</h2>
      <ul>
        <li>
          <strong>No scores.</strong> Not hidden ones, not &quot;editor&apos;s picks&quot;. The facts we show (time, size,
          errors) are measurements, never rankings.
        </li>
        <li>
          <strong>No edits.</strong> What a model delivered is what you see, bugs included.
        </li>
        <li>
          <strong>No vendor money.</strong> {SITE.name} is independent. It isn&apos;t affiliated with, sponsored by or paid by
          Anthropic, OpenAI or any other model vendor. If that ever changes, it will say so on every page it affects.
        </li>
        <li>
          <strong>Everything reproducible.</strong> Prompts, commands, settings and recording scripts are published.{" "}
          <Link href="/methodology">See how we test.</Link>
        </li>
      </ul>
      <h2>What&apos;s next</h2>
      <p>
        Round 01 covered two Claude models and two GPT models. Round 02 put OpenAI&apos;s newer GPT-6.3 Astra and GPT-6.2 Sol
        through the same briefs; Claude Fable 5.2 and Google&apos;s and xAI&apos;s coding agents are next. If there&apos;s a brief you&apos;d like to see, or a model we should add,{" "}
        <Link href="/contact">tell us</Link>.
      </p>
    </DocPage>
  );
}
