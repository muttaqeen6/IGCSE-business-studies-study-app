import { COMMAND_WORDS, DECISION_STEPS, EXPLAIN_STEPS } from '../data/examSkills'

function Steps({ title, steps }: { title: string; steps: { step: string; how: string }[] }) {
  return (
    <section className="panel p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
      <ol className="space-y-2">
        {steps.map(({ step, how }, i) => (
          <li key={step} className="flex gap-3">
            <span className="w-4 shrink-0 text-muted">{i + 1}</span>
            <span>
              <span className="font-medium">{step}.</span> <span className="text-muted">{how}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function Practice() {
  return (
    <div className="space-y-4">
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Steps title="Explain answers" steps={EXPLAIN_STEPS} />
        <Steps title="Decision answers" steps={DECISION_STEPS} />
      </div>
      <section className="panel" aria-labelledby="words-title">
        <div className="p-4">
          <h2 id="words-title" className="font-semibold">
            Command words
          </h2>
          <p className="mt-1 text-sm text-muted">
            Study guidance with made-up businesses, not Cambridge mark schemes.
          </p>
        </div>
        <dl>
          {COMMAND_WORDS.map((c) => (
            <div key={c.word} className="grid gap-x-6 gap-y-2 border-t p-4 md:grid-cols-[120px_1fr]">
              <dt className="font-medium">{c.word}</dt>
              <dd className="max-w-[68ch] space-y-2">
                <p>{c.write}</p>
                <p className="text-muted">
                  <span className="text-text">Question:</span> {c.question}
                </p>
                <p className="text-muted">
                  <span className="text-text">Answer:</span> {c.answer}
                </p>
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
