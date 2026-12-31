// Study guidance written for this app. It is not Cambridge wording and does not
// come from any mark scheme. The example businesses are made up.

export interface CommandWord {
  word: string
  write: string
  question: string
  answer: string
}

export const COMMAND_WORDS: CommandWord[] = [
  {
    word: 'Calculate',
    write: 'Work out a number. Show the formula, the figures and the unit.',
    question: 'Calculate total cost. Fixed costs are $2,000 and variable costs are $3,500.',
    answer: 'Total cost = fixed costs + variable costs = $2,000 + $3,500 = $5,500.',
  },
  {
    word: 'Consider',
    write: 'Weigh up the options or both sides, then say what you think and why.',
    question: 'Consider whether a bakery should start selling online.',
    answer:
      'Selling online could reach customers who live too far away to visit, which may raise sales. However, fresh bread must arrive the same day, so delivery would add to costs. It is worth doing for cakes, which keep for longer, but not yet for bread.',
  },
  {
    word: 'Define',
    write: 'Give the exact meaning of the term. An example alone is not a definition.',
    question: 'Define opportunity cost.',
    answer: 'The next best alternative given up when a choice is made.',
  },
  {
    word: 'Explain',
    write: 'Make a point, then use “because” and “so” to show how or why it matters.',
    question: 'Explain one benefit to a café of training its staff.',
    answer:
      'Trained staff make fewer mistakes with orders. This is because they know the menu and equipment, so the café wastes less food and its costs fall.',
  },
  {
    word: 'Identify',
    write: 'Name it briefly. No explanation is needed.',
    question: 'Identify two stakeholders of a school shoe shop.',
    answer: 'Customers and suppliers.',
  },
  {
    word: 'Justify',
    write: 'Support a decision with reasons and evidence, and show why it beats the alternative.',
    question: 'Justify which source of finance a taxi firm should use to buy one car.',
    answer:
      'The firm should use hire purchase. It spreads the cost over the years when the car earns fares, so cash is not drained at once. An overdraft is quicker to arrange, but it suits short-term needs and the bank can ask for it back. Hire purchase costs more in total than paying cash, but the firm keeps enough cash to run each day.',
  },
  {
    word: 'Outline',
    write: 'Give the main point and add a little detail or context.',
    question: 'Outline one reason why a small hair salon might stay small.',
    answer: 'The owner may want to keep personal contact with regular clients, which is harder with several salons.',
  },
  {
    word: 'State',
    write: 'Give a short, clear fact or point. No explanation is needed.',
    question: 'State one example of a fixed cost.',
    answer: 'Rent.',
  },
]

export const EXPLAIN_STEPS = [
  { step: 'Point', how: 'Answer the question directly.' },
  { step: 'Context', how: 'Use a fact from the case.' },
  { step: 'Reason', how: 'Say why it happens.' },
  { step: 'Result', how: 'Say what it leads to for the business.' },
]

export const DECISION_STEPS = [
  { step: 'Choice', how: 'Say which option you pick.' },
  { step: 'Reason', how: 'Give your strongest reason.' },
  { step: 'Case evidence', how: 'Back it with a figure or fact from the case.' },
  { step: 'Consequence', how: 'Say what happens as a result.' },
  { step: 'Alternative or limit', how: 'Say why the other option is weaker, or what could go wrong.' },
  { step: 'Justified conclusion', how: 'Say why your choice is still best here.' },
]
