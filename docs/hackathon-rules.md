# #BuildHybridAI 2026: project rules reference

Reviewed: **2026-11-21**. This is a paraphrased engineering summary, not the full
rulebook. The official sources govern; recheck them before submission.

## Build and submission checklist

Source: [hackathon requirements and judging criteria](https://firebasehybridaihackathon.devpost.com/).

- Use Firebase AI Logic for actual runtime inference, with local execution and
  cloud fallback; naming the SDK in documentation is insufficient.
- Support at least one platform: Web/Chrome or Android with Gemini Nano 4, or
  iOS with Apple Foundation Models through Firebase AI Logic. Multiple platforms
  are favored but optional.
- Enable App Check; submission debug tokens are accepted. Other Firebase products
  are encouraged.
- Publish a GitHub/GitLab repository with source, assets, setup instructions and
  an open-source license. Apache is preferred, not mandatory.
- Submit a description explaining features, value and Firebase AI Logic usage.
  Disclose pre-existing work and summarize changes made during the contest.
- Provide a public YouTube demo, at most three minutes, showing the app working
  on its claimed platforms. Use English or English subtitles.
- Supply a working demo/test build; hosting is encouraged.

Judging considers technical execution and hybrid inference, coherent product
design, credible impact, and originality/problem understanding.

## Dates, access and conduct

Source: [official rules, sections 3–8](https://firebasehybridaihackathon.devpost.com/rules).

- Submission window: November 11–30, 2026; deadline **November 30, 14:00 PST**
  (**December 1, 00:00 Europe/Riga**).
- Judging: December 10–16, 2026. Keep testing access free and unrestricted through
  its end. The app must work consistently as described and demonstrated.
- Review section 3 for age, location, employment and other eligibility exclusions;
  every team member must qualify and be listed, with one representative.
- New projects qualify; existing projects require substantial contest-period work.
- Obtain rights for third-party software and data; respect licenses and privacy.
- Exclude production credentials, confidential information and personally
  identifiable data from the repository, submission and testing instructions.
- Avoid prohibited content and third-party advertising, logos, trademarks or
  implied endorsements; review section 6 for the full restrictions.
- Submission edits close at the deadline, except organizer-authorized corrections.

## Demo data: project interpretation

The [official rules](https://firebasehybridaihackathon.devpost.com/rules) do not
specify live wearable integration or real athlete records. Our interpretation:
labelled synthetic or appropriately de-identified demo inputs are suitable;
this is not an explicit organizer ruling on datasets. Inference must still run.

PocketPacer choices in [AGENTS.md](../AGENTS.md): demo-first without a Garmin
account, optional personal export, Apache 2.0, cloud opt-in, source badges and
post-inference safety checks. These implementation choices do not all originate
in the contest rules. Keep demo data labels and limitations clear.
