import type { CoverTemplate } from "./model.ts";
export type CoverSample = {
    id: string;
    label: string;
    hint: string;
    template: CoverTemplate;
    greeting: string;
    body: string;
    closing: string;
};
export const COVER_SAMPLES: CoverSample[] = [
    { id: "general", label: "General application", hint: "Any role, one page", template: "classic",
        greeting: "Dear [Hiring Manager's name],",
        body: "I am applying for the [Job title] position at [Company]. With [number] years of experience in [your field], I have built a record of [one result you are proud of], and I would bring the same focus to your team.\n\nIn my current role at [Current company], I [main responsibility]. Last year I [specific achievement with a number, such as \"cut response times by 30%\"]. Your listing asks for [skill from the job post], which is the work I enjoy most and do every week.\n\nI admire [something specific about the company: a product, a value, a recent project]. I would welcome the chance to discuss how I can help [Company] [goal from the job post]. Thank you for your time and consideration.",
        closing: "Sincerely," },
    { id: "short", label: "Short and simple", hint: "Three quick paragraphs", template: "simple",
        greeting: "Dear [Hiring Manager's name],",
        body: "I would like to apply for the [Job title] role at [Company]. I have [number] years of experience in [your field] and a strong record in [key skill from the job post].\n\nMost recently, I [one achievement with a number]. I am confident I can bring the same results to your team.\n\nMy resume is attached. I would be glad to talk at a time that suits you.",
        closing: "Kind regards," },
    { id: "experienced", label: "Experienced professional", hint: "Senior and leadership roles", template: "executive",
        greeting: "Dear [Hiring Manager's name],",
        body: "I am writing to express my interest in the [Job title] role at [Company]. Over [number] years in [industry], I have led [teams, programs or budgets you managed] and delivered [headline result, such as \"$2M in annual savings\"].\n\nAt [Current company], I [the biggest change you led]. I built [a process, team or system], which [measurable outcome]. I also mentored [number] people, [number] of whom now lead teams of their own.\n\n[Company] is [growing into a new market, rebuilding a team, launching a product]. That is the kind of challenge I do my best work on. I would welcome a conversation about your priorities for this role and how my experience can help you reach them.",
        closing: "Yours sincerely," },
    { id: "entry", label: "Entry level or graduate", hint: "First job, little experience", template: "modern",
        greeting: "Dear [Hiring Manager's name],",
        body: "I recently graduated from [School] with a degree in [subject], and I am excited to apply for the [Job title] position at [Company].\n\nDuring my studies, I [a relevant project, internship or part-time job]. I [what you did and the result], which taught me [a skill the job post asks for]. I also [a club, volunteer role or side project] where I practiced [another relevant skill].\n\nI learn quickly, I take ownership of my work, and I would be proud to start my career at [Company]. Thank you for considering my application. I look forward to hearing from you.",
        closing: "Best regards," },
    { id: "career-change", label: "Career change", hint: "Moving into a new field", template: "elegant",
        greeting: "Dear [Hiring Manager's name],",
        body: "After [number] years in [previous field], I am moving into [new field], and the [Job title] role at [Company] is exactly where I want to grow.\n\nMy background gives me skills that transfer directly. In [previous role], I [a task that matches the new job], and I [result with a number]. To prepare for this change, I completed [course, certificate or project] and [what you built or learned].\n\nI bring a fresh perspective along with proven habits: [two strengths, such as \"clear communication and careful planning\"]. I would welcome the chance to show how my experience can add value to your team.",
        closing: "Sincerely," },
    { id: "internship", label: "Internship", hint: "Students applying for a placement", template: "minimal",
        greeting: "Dear [Hiring Manager's name],",
        body: "I am a [year] student studying [subject] at [School], and I am applying for the [Internship title] at [Company] for [season and year].\n\nIn my coursework I [a relevant class project and what you made]. I am comfortable with [tools or skills from the listing], and I enjoy [the kind of work the internship involves].\n\nI am eager to learn from your team and contribute from the first week. Thank you for your consideration. I am available for an interview at your convenience.",
        closing: "Thank you," },
    { id: "referral", label: "Referred by a contact", hint: "Someone recommended you", template: "bold",
        greeting: "Dear [Hiring Manager's name],",
        body: "[Referrer's name], [their role] at [Company], suggested I reach out about the [Job title] opening. [He, she or they] thought my experience in [your field] would be a strong fit for your team.\n\nFor the past [number] years, I have [main responsibility]. Recently I [achievement with a number]. From what [Referrer's first name] told me about [team or project], those are the same challenges you are working on now.\n\nI would value the chance to learn more about the role and share how I can help. Thank you for your time.",
        closing: "Best regards," },
    { id: "remote", label: "Remote role", hint: "Work-from-home positions", template: "compact",
        greeting: "Dear [Hiring Manager's name],",
        body: "I am applying for the remote [Job title] position at [Company]. I have worked remotely for [number] years and know how to deliver without being in the same room as my team.\n\nIn my current role, I [main responsibility] across [number] time zones. I keep projects moving with clear written updates, well-run meetings and tools such as [tools you use]. Last quarter I [a result with a number].\n\nI am self-directed, responsive and comfortable owning my work end to end. I would welcome the chance to discuss how I can contribute to [Company]'s distributed team.",
        closing: "Kind regards," }
];
