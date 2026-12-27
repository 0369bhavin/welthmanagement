import { memo, useRef } from 'react'
import useDialogAccessibility from '../../../hooks/useDialogAccessibility'

function RiskQuestionnaireModal({
  questions,
  riskAnswers,
  riskQuestionIndex,
  setRiskAnswers,
  setRiskQuestionIndex,
  setRiskQuestionnaireOpen,
  onComplete,
}) {
  const currentQuestion = questions[riskQuestionIndex]
  const dialogRef = useRef(null)
  useDialogAccessibility(true, () => setRiskQuestionnaireOpen(false), dialogRef)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-3 backdrop-blur-[1px] sm:p-6"
      onClick={() => setRiskQuestionnaireOpen(false)}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="risk-questionnaire-title"
        className="relative my-auto max-h-[min(90vh,760px)] w-full max-w-3xl overflow-y-auto rounded-xl bg-white px-5 py-8 shadow-2xl focus:outline-none sm:px-10 sm:py-10"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setRiskQuestionnaireOpen(false)}
          aria-label="Close risk questionnaire"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-xl text-[#596383] transition hover:bg-[#f5f6fb] hover:text-[#4059e8]"
        >
          ×
        </button>

        <div className="mx-auto max-w-xl text-center">
          <h2 id="risk-questionnaire-title" className="text-xl font-bold tracking-tight text-[#343b63] sm:text-2xl">
            Investment Risk Profiling Questionnaire
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-xs leading-5 text-[#596383]">
            Understanding your risk profile will help us make investment recommendations that are suitable for you. Your information will be reviewed periodically.
          </p>
        </div>

        <div className="mx-auto mt-7 flex max-w-lg items-center gap-3">
          <div
            className="flex flex-1 gap-1"
            role="progressbar"
            aria-label="Questionnaire progress"
            aria-valuemin={0}
            aria-valuemax={questions.length}
            aria-valuenow={riskQuestionIndex + 1}
          >
            {questions.map((question, index) => (
              <span
                key={question.question}
                className={`h-1.5 flex-1 rounded-full ${
                  index <= riskQuestionIndex ? 'bg-[#13c7aa]' : 'bg-[#e2e5eb]'
                }`}
              />
            ))}
          </div>
          <span className="text-xs font-semibold text-[#596383]">
            {Math.round(((riskQuestionIndex + 1) / questions.length) * 100)}%
          </span>
        </div>

        <div className="mx-auto mt-8 max-w-xl">
          <p id="risk-current-question" className="text-sm font-semibold leading-6 text-[#343b63]">
            {riskQuestionIndex + 1}. {currentQuestion.question}
          </p>
          <div role="group" aria-labelledby="risk-current-question" className="mt-4 space-y-2.5">
            {currentQuestion.answers.map((answer) => {
              const selected = riskAnswers[riskQuestionIndex] === answer
              return (
                <button
                  type="button"
                  key={answer}
                  aria-pressed={selected}
                  onClick={() => {
                    setRiskAnswers((previous) => {
                      const updated = [...previous]
                      updated[riskQuestionIndex] = answer
                      return updated
                    })
                  }}
                  className={`min-h-11 w-full rounded-md border px-4 py-2.5 text-left text-xs leading-5 transition sm:text-sm ${
                    selected
                      ? 'border-[#7188ff] bg-[#f4f6ff] font-semibold text-[#4059e8]'
                      : 'border-transparent bg-white text-[#58617f] hover:border-[#dce2ff] hover:bg-[#fafbff]'
                  }`}
                >
                  {answer}
                </button>
              )
            })}
          </div>

          <div className="mt-7 flex items-center justify-between border-t border-[#f0f1f6] pt-5">
            <button
              type="button"
              disabled={riskQuestionIndex === 0}
              onClick={() => setRiskQuestionIndex((index) => Math.max(index - 1, 0))}
              className="rounded-md px-4 py-2 text-sm font-medium text-[#68708f] transition hover:bg-[#f5f6fb] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Back
            </button>
            <button
              type="button"
              disabled={!riskAnswers[riskQuestionIndex]}
              onClick={() => {
                if (riskQuestionIndex === questions.length - 1) {
                  setRiskQuestionnaireOpen(false)
                  onComplete(riskAnswers)
                  return
                }
                setRiskQuestionIndex((index) => index + 1)
              }}
              className="rounded-md bg-[#4059e8] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#354ecf] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {riskQuestionIndex === questions.length - 1 ? 'Complete' : 'Next'}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

export default memo(RiskQuestionnaireModal)
