export const Local_8d529aa696be: readonly [
    {
        readonly id: "all";
        readonly name: "All";
    },
    {
        readonly id: "text";
        readonly name: "Text";
    },
    {
        readonly id: "image";
        readonly name: "Image";
    },
    {
        readonly id: "food";
        readonly name: "Food";
    },
    {
        readonly id: "study";
        readonly name: "Study";
    },
    {
        readonly id: "home";
        readonly name: "Home";
    },
    {
        readonly id: "style";
        readonly name: "Style";
    },
    {
        readonly id: "work";
        readonly name: "Work";
    },
    {
        readonly id: "everyday";
        readonly name: "Everyday";
    }
] = ([{ id: "all", name: "All" }, { id: "text", name: "Text" }, { id: "image", name: "Image" }, { id: "food", name: "Food" }, { id: "study", name: "Study" }, { id: "home", name: "Home" }, { id: "style", name: "Style" }, { id: "work", name: "Work" }, { id: "everyday", name: "Everyday" }]) as readonly [
    {
        readonly id: "all";
        readonly name: "All";
    },
    {
        readonly id: "text";
        readonly name: "Text";
    },
    {
        readonly id: "image";
        readonly name: "Image";
    },
    {
        readonly id: "food";
        readonly name: "Food";
    },
    {
        readonly id: "study";
        readonly name: "Study";
    },
    {
        readonly id: "home";
        readonly name: "Home";
    },
    {
        readonly id: "style";
        readonly name: "Style";
    },
    {
        readonly id: "work";
        readonly name: "Work";
    },
    {
        readonly id: "everyday";
        readonly name: "Everyday";
    }
];
export type Local_e9b326dc949a = typeof Local_8d529aa696be[number]["id"];
export function local_382f4170a2ff(query: string, filter: Local_e9b326dc949a): ({
    kind: "text";
    local_a39a7ffad4a3: import("./unit_8d4d634ab5cefb83.ts").Local_24f561d1c574;
} | {
    kind: "image";
    local_a39a7ffad4a3: import("./unit_b235d1ca4bb3f890.ts").Local_dec2ec8fac0b;
})[] { return []; }
export function local_2c24f1ad554a(id: string): {
    tags: ("text" | "image" | "home" | "style" | "all" | "food" | "study" | "work" | "everyday")[];
    keywords: string;
} { return { tags: [], keywords: '' }; }
