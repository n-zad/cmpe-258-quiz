const QUIZ_DATA_ID = "quiz-data";

let questions = [];
let answers = [];
let currentIndex = 0;
let answered = false;

const topicEl = document.getElementById("topic");
const questionEl = document.getElementById("question");
const choicesEl = document.getElementById("choices");
const explanationEl = document.getElementById("explanation");
const progressEl = document.getElementById("progress");
const nextBtn = document.getElementById("next-btn");
const scoreEl = document.getElementById("score");
const questionMapEl = document.getElementById("question-map");

function escapeHtml(text) {
  const el = document.createElement("span");
  el.textContent = text;
  return el.innerHTML;
}

function showLoadError(message) {
  questionEl.textContent = "Failed to load quiz";
  if (topicEl) topicEl.hidden = true;
  choicesEl.innerHTML = "";
  if (questionMapEl) questionMapEl.innerHTML = "";
  explanationEl.classList.add("visible");
  explanationEl.innerHTML = `
    <p class="result result-incorrect">${message}</p>
    <p class="explanation-text">Check the <code>#quiz-data</code> script tag in <code>index.html</code> contains valid JSON.</p>
  `;
}

function recalcScore() {
  const done = answers.filter(Boolean);
  const correct = done.filter((a) => a.correct).length;
  scoreEl.textContent = done.length ? `Score: ${correct} / ${done.length}` : "";
  return { correct, done: done.length };
}

function createQuestionDot(q, index) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "question-dot unanswered";
  btn.dataset.index = String(index);
  btn.setAttribute("aria-label", `Question ${index + 1}`);

  const num = document.createElement("span");
  num.className = "dot-number";
  num.textContent = String(index + 1);

  const tip = document.createElement("span");
  tip.className = "dot-tooltip";
  tip.innerHTML = `<strong>${escapeHtml(q.topic || "Question")}</strong><span>${escapeHtml(q.question)}</span>`;

  btn.appendChild(num);
  btn.appendChild(tip);
  btn.addEventListener("click", () => goToQuestion(index));
  return btn;
}

function buildQuestionMap() {
  if (!questionMapEl) return;

  questionMapEl.innerHTML = "";

  const finalStart = questions.findIndex((q) => q.topic?.startsWith("Final"));
  const split = finalStart === -1 ? questions.length : finalStart;

  const sections = [
    { label: "Midterm Review", variant: "midterm", start: 0, end: split },
    { label: "Final Review", variant: "final", start: split, end: questions.length },
  ];

  sections.forEach(({ label, variant, start, end }) => {
    if (start >= end) return;

    const section = document.createElement("section");
    section.className = `question-map-section question-map-section--${variant}`;

    const heading = document.createElement("p");
    heading.className = "question-map-section-label";
    heading.textContent = `${label} · ${end - start} questions`;

    const dots = document.createElement("div");
    dots.className = "question-map-dots";

    for (let i = start; i < end; i++) {
      dots.appendChild(createQuestionDot(questions[i], i));
    }

    section.appendChild(heading);
    section.appendChild(dots);
    questionMapEl.appendChild(section);
  });

  updateQuestionMap();
}

function updateQuestionMap() {
  if (!questionMapEl) return;

  const dots = questionMapEl.querySelectorAll(".question-dot");
  dots.forEach((dot) => {
    const i = Number(dot.dataset.index);
    dot.classList.remove("current", "correct", "incorrect", "unanswered");
    const result = answers[i];
    if (i === currentIndex) dot.classList.add("current");
    if (result) {
      dot.classList.add(result.correct ? "correct" : "incorrect");
    } else {
      dot.classList.add("unanswered");
    }
  });
}

function goToQuestion(index) {
  if (index < 0 || index >= questions.length) return;
  currentIndex = index;
  nextBtn.onclick = handleNext;
  renderQuestion();
}

function showExplanation(q, isCorrect, selectedIndex) {
  explanationEl.innerHTML = `
    <p class="result ${isCorrect ? "result-correct" : "result-incorrect"}">
      ${isCorrect ? "Correct!" : "Incorrect."}
      The correct answer is: <strong>${escapeHtml(q.choices[q.correct])}</strong>
    </p>
    <p class="explanation-text">${q.explanation}</p>
  `;
  explanationEl.classList.add("visible");
}

function applyChoiceStyles(selectedIndex) {
  const q = questions[currentIndex];
  const buttons = choicesEl.querySelectorAll(".choice");

  buttons.forEach((b, i) => {
    b.disabled = true;
    b.classList.remove("correct", "incorrect");
    if (i === q.correct) b.classList.add("correct");
    else if (i === selectedIndex) b.classList.add("incorrect");
  });
}

function parseEmbeddedQuestions() {
  const el = document.getElementById(QUIZ_DATA_ID);
  if (!el) {
    showLoadError("Missing embedded quiz data (<code>#quiz-data</code> script tag).");
    return;
  }

  const raw = el.textContent.trim();
  if (!raw) {
    showLoadError("Quiz data is empty.");
    return;
  }

  try {
    const data = JSON.parse(raw);
    questions = Array.isArray(data) ? data : data.questions;

    if (!Array.isArray(questions) || questions.length === 0) {
      showLoadError("No questions found in the embedded JSON.");
      return;
    }

    answers = Array(questions.length).fill(null);
    buildQuestionMap();
    renderQuestion();
  } catch (err) {
    showLoadError(`Invalid JSON: ${err.message}`);
  }
}

function loadQuestions() {
  nextBtn.disabled = true;
  parseEmbeddedQuestions();
}

function renderQuestion() {
  const q = questions[currentIndex];
  const prior = answers[currentIndex];
  answered = prior !== null;

  if (q.topic) {
    topicEl.textContent = q.topic;
    topicEl.hidden = false;
    topicEl.classList.toggle("topic-midterm", q.topic.startsWith("Midterm"));
    topicEl.classList.toggle("topic-final", q.topic.startsWith("Final"));
  } else {
    topicEl.hidden = true;
  }

  questionEl.textContent = q.question;
  progressEl.textContent = `Question ${currentIndex + 1} of ${questions.length}`;
  explanationEl.classList.remove("visible");
  explanationEl.innerHTML = "";

  const onLast = currentIndex === questions.length - 1;
  nextBtn.textContent = onLast ? "See Results" : "Next Question";
  nextBtn.disabled = !answered;

  choicesEl.innerHTML = "";
  q.choices.forEach((choice, i) => {
    const btn = document.createElement("button");
    btn.className = "choice";
    btn.textContent = choice;
    btn.addEventListener("click", () => selectAnswer(i));
    choicesEl.appendChild(btn);
  });

  if (prior) {
    applyChoiceStyles(prior.choiceIndex);
    showExplanation(q, prior.correct, prior.choiceIndex);
  }

  updateQuestionMap();
}

function selectAnswer(index) {
  if (answered) return;

  const q = questions[currentIndex];
  const isCorrect = index === q.correct;

  answered = true;
  answers[currentIndex] = { choiceIndex: index, correct: isCorrect };

  applyChoiceStyles(index);
  showExplanation(q, isCorrect, index);
  recalcScore();
  updateQuestionMap();

  nextBtn.disabled = false;
}

function showResults() {
  const { correct } = recalcScore();
  const pct = Math.round((correct / questions.length) * 100);

  topicEl.hidden = true;
  questionEl.textContent = "Quiz Complete!";
  choicesEl.innerHTML = "";
  explanationEl.classList.add("visible");
  explanationEl.innerHTML = `
    <p class="result">You scored <strong>${correct} out of ${questions.length}</strong> (${pct}%)</p>
    <p class="explanation-text">Review any questions you missed and revisit the CMPE 258 Midterm and Final Review slides for deeper understanding.</p>
  `;
  nextBtn.textContent = "Restart Quiz";
  nextBtn.disabled = false;
  nextBtn.onclick = restartQuiz;
  updateQuestionMap();
}

function restartQuiz() {
  currentIndex = 0;
  answers = Array(questions.length).fill(null);
  scoreEl.textContent = "";
  nextBtn.onclick = handleNext;
  renderQuestion();
}

function handleNext() {
  if (currentIndex < questions.length - 1) {
    currentIndex++;
    renderQuestion();
  } else {
    showResults();
  }
}

nextBtn.addEventListener("click", handleNext);
loadQuestions();
