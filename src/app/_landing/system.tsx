const parts = [
  {
    who: 'ai',
    by: 'AI',
    title: 'Reads',
    detail: 'Finds figures and clauses in the papers. Decides nothing.',
  },
  {
    who: 'person',
    by: 'You',
    title: 'Confirm',
    detail: 'Check each fact against the words it came from.',
  },
  {
    who: 'code',
    by: 'Fixed code',
    title: 'Verifies',
    detail: 'Same facts, same answer, every step shown.',
  },
  {
    who: 'code',
    by: 'Fixed code',
    title: 'Drafts',
    detail: 'Puts the exact figures into approved letter wording.',
  },
  {
    who: 'person',
    by: 'You',
    title: 'Approve',
    detail: 'Read it, change it and send it yourself.',
  },
];

/** Who does what: one row for the AI, one for fixed code and one for people. */
export function System() {
  return (
    <section id="system" className="system" aria-labelledby="title-system">
      <h2 id="title-system">
        The AI reads. <span>It never decides.</span>
      </h2>
      <div className="system-plan">
        <div className="system-lanes" aria-hidden="true">
          <span>AI</span>
          <span>Fixed code</span>
          <span>People</span>
        </div>
        <svg viewBox="0 0 500 300" preserveAspectRatio="none" aria-hidden="true">
          <path pathLength="1" d="M50 50H100V250H200V150H400V250H450" />
        </svg>
        <ol>
          {parts.map(({ who, by, title, detail }) => (
            <li key={title} className={`is-${who}`}>
              <p className="meta">{by}</p>
              <h3>{title}</h3>
              <p>{detail}</p>
            </li>
          ))}
        </ol>
      </div>
      <p className="system-note">
        In this prototype the demo readings were prepared by hand. The checks, the rules and the
        letter are the real ones.
      </p>
    </section>
  );
}
