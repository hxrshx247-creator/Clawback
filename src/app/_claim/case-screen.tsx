'use client';

import { useState } from 'react';
import type { CaseAction, CaseProgress } from '@/cases';
import { findDeadlines } from '@/engine';
import {
  formatDate,
  replyTypeSchema,
  type CheckReport,
  type ClaimFacts,
  type CountryPack,
  type Reply,
} from '@/schemas';
import { logNames, replyNames, stateNames } from './case-text';
import { EscalationView } from './escalation-view';
import { RulePassport } from './rule-passport';

interface Props {
  progress: CaseProgress;
  /** True when the account has a copy. */
  isSaved: boolean;
  facts: ClaimFacts;
  report: CheckReport;
  pack: CountryPack;
  today: string;
  problem: string | null;
  onAction: (action: CaseAction) => void;
}

function textOf(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

function ReplyForm({
  today,
  sentOn,
  onAction,
}: Pick<Props, 'today' | 'onAction'> & { sentOn: string }) {
  return (
    <form
      className="upload"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const type = replyTypeSchema.safeParse(form.get('type'));
        if (!type.success) return;
        onAction({
          type: 'record-reply',
          reply: {
            id: crypto.randomUUID(),
            receivedOn: textOf(form, 'receivedOn'),
            type: type.data,
            summary: textOf(form, 'summary'),
          },
        });
      }}
    >
      <div className="field">
        <label htmlFor="reply-date">Date of the reply</label>
        <input id="reply-date" name="receivedOn" type="date" min={sentOn} max={today} required />
      </div>
      <div className="field">
        <label htmlFor="reply-type">What did they say?</label>
        <select id="reply-type" name="type" required defaultValue="">
          <option value="" disabled>
            Choose one
          </option>
          {replyTypeSchema.options.map((type) => (
            <option key={type} value={type}>
              {replyNames[type]}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="reply-summary">Short note (you can leave this blank)</label>
        <textarea id="reply-summary" name="summary" rows={3} maxLength={500} />
      </div>
      <div>
        <button type="submit" className="quiet">
          Enter this reply
        </button>
      </div>
    </form>
  );
}

function WaitingReply({ reply, onAction }: { reply: Reply; onAction: Props['onAction'] }) {
  return (
    <div className="panel">
      <h3>Is this right?</h3>
      <p>
        On {formatDate(reply.receivedOn)}: {replyNames[reply.type]}.
        {reply.summary && ` “${reply.summary}”`}
      </p>
      <p>Nothing changes until you confirm it.</p>
      <div className="actions">
        <button
          type="button"
          onClick={() => {
            onAction({ type: 'confirm-reply', id: reply.id, replyType: reply.type });
          }}
        >
          Yes, that is what they said
        </button>
        <button
          type="button"
          className="quiet"
          onClick={() => {
            onAction({ type: 'discard-reply', id: reply.id });
          }}
        >
          No, enter it again
        </button>
      </div>
    </div>
  );
}

/** Where the case stands, what to do next and by when. */
export function CaseScreen(props: Props) {
  const { progress, isSaved, facts, report, pack, today, problem, onAction } = props;
  const [showLog, setShowLog] = useState(false);
  const { state, letterSentOn: sentOn, replies } = progress;
  if (sentOn === null) return null;
  const { replyTarget, escalation } = findDeadlines(sentOn, replies, pack);
  const waiting = replies.find(({ confirmedAt }) => confirmedAt === null);
  const lastReply = replies.filter(({ confirmedAt }) => confirmedAt !== null).at(-1);
  const isOpen = escalation !== null && today >= escalation.opensOn;
  const isLate = replyTarget !== null && today > replyTarget.date;
  const canEscalate = isOpen && (state === 'replied' || state === 'no-reply');
  const authority = pack.escalationAuthority;
  const decidedOn = facts.decision.decisionDate.value;
  const act = (action: CaseAction, label: string, className = 'quiet') => (
    <button
      type="button"
      className={className}
      onClick={() => {
        onAction(action);
      }}
    >
      {label}
    </button>
  );

  const dates = [
    replyTarget && {
      on: replyTarget.date,
      item: (
        <li key="target" className={isLate ? 'is-past' : undefined}>
          <span className="when">{formatDate(replyTarget.date)}</span>
          <h3>The insurer should answer by this date</h3>
          <details>
            <summary>The rule behind it</summary>
            <div className="result-body">
              <RulePassport use={replyTarget.rule} pack={pack} />
            </div>
          </details>
        </li>
      ),
    },
    escalation && {
      on: escalation.opensOn,
      item: (
        <li key="opens" className={isOpen ? 'is-past' : undefined}>
          <span className="when">{formatDate(escalation.opensOn)}</span>
          <h3>{isOpen ? `The ${authority} is open to you` : `The ${authority} opens to you`}</h3>
          <p>
            {escalation.because === 'reply'
              ? 'Counted from the insurer’s reply.'
              : 'Counted from the day you sent the complaint. A refusal before then opens it sooner.'}{' '}
            Complain by {formatDate(escalation.closesOn)}.
          </p>
          <details>
            <summary>The rule behind it</summary>
            <div className="result-body">
              <RulePassport use={escalation.rule} pack={pack} />
            </div>
          </details>
        </li>
      ),
    },
  ]
    .filter((entry) => entry !== null)
    .sort((a, b) => a.on.localeCompare(b.on))
    .map(({ item }) => item);

  return (
    <>
      <div className="screen-only">
        <h1 tabIndex={-1}>{stateNames[state]}</h1>
        <p className="lead">
          You sent the complaint on {formatDate(sentOn)}.
          {lastReply &&
            ` On ${formatDate(lastReply.receivedOn)}: ${replyNames[lastReply.type].toLowerCase()}.`}
        </p>
        {!isSaved && (
          <p className="tag">
            This case is kept in this browser tab only, and goes when you close it.
          </p>
        )}
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}

        <div className={state === 'closed' ? undefined : 'columns case'}>
          {state !== 'closed' && (
            <section className="sheet" aria-labelledby="title-next">
              <h2 id="title-next">What to do next</h2>
              {waiting && <WaitingReply reply={waiting} onAction={onAction} />}
              {(state === 'sent' || state === 'no-reply') && !waiting && (
                <>
                  <p>
                    {state === 'sent'
                      ? 'When the insurer answers, enter the reply here.'
                      : 'If the insurer answers after all, enter the reply here.'}
                  </p>
                  <ReplyForm today={today} sentOn={sentOn} onAction={onAction} />
                  {state === 'sent' && isLate && (
                    <div className="actions section-actions">
                      {act({ type: 'mark-no-reply' }, 'They have not replied')}
                    </div>
                  )}
                </>
              )}
              {state === 'replied' && (
                <div className="actions">
                  {lastReply?.type === 'documents-requested' &&
                    act({ type: 'documents-sent' }, 'I have sent the documents', '')}
                  {act({ type: 'new-facts' }, 'Check again with new facts')}
                  {act({ type: 'close' }, 'Close the case')}
                </div>
              )}
              {canEscalate && (
                <div className="section-actions">
                  <p>You can now take this to the {authority}.</p>
                  {act({ type: 'escalate' }, `Prepare the file for the ${authority}`, 'primary')}
                </div>
              )}
              {state === 'escalation-ready' && (
                <div className="actions">
                  <p>Read the file below, approve it, then submit it yourself.</p>
                  {act({ type: 'close' }, 'Close the case')}
                </div>
              )}
            </section>
          )}

          <section aria-labelledby="title-dates">
            <h2 id="title-dates">The dates that matter</h2>
            <ol className="timeline">
              {decidedOn !== null && (
                <li className="is-past">
                  <span className="when">{formatDate(decidedOn)}</span>
                  <h3>The insurer decided</h3>
                </li>
              )}
              <li className="is-past">
                <span className="when">{formatDate(sentOn)}</span>
                <h3>You sent the complaint</h3>
              </li>
              {dates}
            </ol>
          </section>
        </div>
      </div>

      {state === 'escalation-ready' && (
        <EscalationView
          progress={progress}
          facts={facts}
          report={report}
          pack={pack}
          today={today}
          onApprove={() => {
            onAction({ type: 'approve-escalation' });
          }}
        />
      )}

      <section aria-labelledby="title-log" className="screen-only">
        <h2 id="title-log">What has happened</h2>
        <button
          type="button"
          className="quiet"
          aria-expanded={showLog}
          onClick={() => {
            setShowLog(!showLog);
          }}
        >
          {showLog ? 'Hide the log' : `Show the log (${progress.actionLog.length})`}
        </button>
        {showLog && (
          <ol className="log section-actions">
            {progress.actionLog.map(({ at, action }, index) => (
              <li key={index}>
                <time dateTime={at}>
                  {new Date(at).toLocaleString('en-GB', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </time>
                <span>{logNames[action]}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
