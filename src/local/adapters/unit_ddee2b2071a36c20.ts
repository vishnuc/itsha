export type Local_caa6f78149fa = Record<string, string | number | boolean | string[]>;
export type RewriteTone = "formal" | "friendly" | "shorter" | "longer" | "simpler" | "confident" | "polite" | "fix grammar only";
export type QuizType = "mcq" | "truefalse" | "short";
export type TaskInputs = {
    "websnippet.generate": {
        prompt: string;
        html?: string;
        css?: string;
        js?: string;
        search?: boolean;
    };
    "writer.outline": {
        topic: string;
        audience?: string;
        tone?: string;
        length?: number;
    };
    "writer.draft": {
        topic: string;
        outline?: string;
        audience?: string;
        tone?: string;
        length?: number;
    };
    "writer.revise": {
        draft: string;
        instruction: string;
    };
    "rewrite.apply": {
        text: string;
        tone: RewriteTone;
    };
    "story.continue": {
        text: string;
        direction?: string;
        genre?: string;
    };
    "story.ideas": {
        premise: string;
        genre?: string;
        count?: number;
        characters?: string;
        chapters?: string;
    };
    "coverletter.draft": {
        resume: string;
        job: string;
        tone?: string;
    };
    "letter.draft": {
        purpose: string;
        recipient?: string;
        facts: string;
        tone?: string;
    };
    "resumecheck.review": {
        resume: string;
        job?: string;
    };
    "quiz.generate": {
        source: string;
        count: number;
        types: QuizType[];
    };
    "trip.plan": {
        destination: string;
        dates?: string;
        length: number;
        pace?: string;
        interests?: string[];
        budget?: string;
        planned?: string;
    };
    "minutes.summarize": {
        transcript: string;
        date?: string;
        attendees?: string;
    };
    "meditation.script": {
        minutes: number;
        focus: string;
        voiceStyle?: string;
    };
    "slides.outline": {
        topic?: string;
        notes?: string;
        count: number;
    };
};
export type TaskId = keyof TaskInputs;
export type ResumeReview = {
    score: number;
    strengths: string[];
    gaps: string[];
    suggestions: {
        text: string;
        quote: string;
    }[];
};
export type QuizQuestion = {
    type: QuizType;
    question: string;
    options?: string[];
    answer: string;
    explanation: string;
};
export type Quiz = {
    questions: QuizQuestion[];
};
export type TripPlan = {
    days: {
        day: number;
        items: {
            time: string;
            title: string;
            note: string;
        }[];
    }[];
};
export type MeetingMinutes = {
    summary: string;
    decisions: string[];
    actions: {
        text: string;
        owner?: string;
        due?: string;
    }[];
    topics: string[];
};
export type SlideOutline = {
    slides: {
        title: string;
        bullets: string[];
        notes: string;
    }[];
};
export type TaskOutputs = {
    "websnippet.generate": {
        html: string;
        css: string;
        js: string;
    };
    "writer.outline": string;
    "writer.draft": string;
    "writer.revise": string;
    "rewrite.apply": string;
    "story.continue": string;
    "story.ideas": string;
    "coverletter.draft": string;
    "letter.draft": string;
    "resumecheck.review": ResumeReview;
    "quiz.generate": Quiz;
    "trip.plan": TripPlan;
    "minutes.summarize": MeetingMinutes;
    "meditation.script": string;
    "slides.outline": SlideOutline;
};
export type Local_6e585e65e27c = {
    local_d8fb0c4926a5: number;
    local_212a1c23d109: number;
};
