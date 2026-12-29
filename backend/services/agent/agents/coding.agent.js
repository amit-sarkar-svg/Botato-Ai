import { specialistReply } from "./specialistReply.js";
import getModel from "../config/llmModel.js";

const extractText = (content) =>
    Array.isArray(content)
        ? content
            .map((part) => (typeof part === "string" ? part : part?.text ?? ""))
            .join("")
        : content;

const codeLanguage = (filename) => {
    const extension = filename.split(".").pop()?.toLowerCase();
    return ({
        html: "html",
        htm: "html",
        css: "css",
        scss: "scss",
        js: "javascript",
        jsx: "jsx",
        mjs: "javascript",
        cjs: "javascript",
        ts: "typescript",
        tsx: "typescript",
        c: "c",
        h: "c",
        cc: "cpp",
        cpp: "cpp",
        cxx: "cpp",
        hpp: "cpp",
        cs: "csharp",
        php: "php",
        rb: "ruby",
        swift: "swift",
        kt: "kotlin",
        kts: "kotlin",
        dart: "dart",
        r: "r",
        lua: "lua",
        pl: "perl",
        ps1: "powershell",
        json: "json",
        py: "python",
        sh: "bash",
        bash: "bash",
        yml: "yaml",
        yaml: "yaml",
        toml: "toml",
        xml: "xml",
        graphql: "graphql",
        gql: "graphql",
        sql: "sql",
        dockerfile: "dockerfile",
        makefile: "makefile",
        md: "markdown",
        java: "java",
        go: "go",
        rs: "rust",
        sol: "solidity",
    })[extension] || "text";
};

const parseProjectFiles = (content) => {
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    if (start < 0 || end < start) return null;

    try {
        const parsed = JSON.parse(content.slice(start, end + 1));
        if (!Array.isArray(parsed.files)) return null;
        return parsed.files.filter(
            (file) =>
                file &&
                typeof file.name === "string" &&
                typeof file.content === "string",
        );
    } catch {
        return null;
    }
};

const renderProjectFiles = (content) => {
    const files = parseProjectFiles(content);
    if (!files?.length) {
        return {
            ai_response: `Here is the generated project data:\n\n\`\`\`json\n${content}\n\`\`\``,
            artifacts: [],
        };
    }

    const renderedFiles = files.map((file) => {
            const filename = file.name.replace(/[\r\n`]/g, "");
            return {
                name: filename,
                content: file.content,
                language: codeLanguage(filename),
            };
        });

    return {
        ai_response: [
            `Generated ${renderedFiles.length} ${renderedFiles.length === 1 ? "file" : "files"}:`,
            ...renderedFiles.map(
                (file) =>
                    `### ${file.name}\n\n\`\`\`${file.language} ${file.name}\n${file.content.replace(/\n?$/, "\n")}\`\`\``,
            ),
        ].join("\n\n"),
        artifacts: [
            {
                id: 0,
                name: "Generated project",
                type: "code",
                files: renderedFiles,
            },
        ],
    };
};

const codingAgent = async (params) => {
    const intentLLM = getModel("intent");
    const llm = getModel("coding");
    const intentResponse = await intentLLM.invoke(`
        You are an intent classifier.

        RETURN only one of these values.
        - CODE_GENERATION
        - CODE_REVIEW
        - CODE_EXPLANATION
        - DEBUGGING
        - OPTIMIZATION
        - CONVERSION
        - DOCUMENTATION

        User Request: ${params.prompt}`);

    const intent = String(extractText(intentResponse?.content) ?? "")
        .trim()
        .toUpperCase();

    if (intent === "CODE_GENERATION") {
        const prompt = `
            You are Botato AI's coding specialist.

            Generate the requested project.

            Respect the programming language and framework the user requests.
            Do not replace a requested language with the default stack.
            If no language is specified, choose the language best suited to the task and briefly state your choice.
            For a website with no requested framework, prefer browser-ready HTML, CSS, and JavaScript files that can run in the built-in preview. Avoid package imports or build steps unless the user asks for them.
            Support Python, JavaScript, TypeScript, Java, C, C++, C#, Go, Rust,
            Ruby, PHP, Swift, Kotlin, Dart, R, Lua, Perl, PowerShell, SQL,
            Bash, HTML, CSS, and other suitable languages.

            Rules:
            - Responsive
            - Modern design
            - User-friendly interface
            - CSS Variables
            - Flexbox/Grid
            - Smooth transitions
            - Smooth animations
            - Accessible
            - SEO-friendly
            - Performance-optimized
            - Scalable
            - Maintainable
            - Testable
            - Documented
            - Version-controlled
            - Deployable
            - Secure

            Return only valid Json.

            Schema:
            {
                "files": [
                    {
                        "name": "index.html",
                        "content": "..."
                    },
                    {
                        "name": "index.css",
                        "content": "..."
                    },
                    {
                        "name": "index.js",
                        "content": "..."
                    }
                ]
            }

            Rules:
            - output must start with {
            - output must end with }
            - No markdown.
            - No extra text.
            - No extra lines.
            - Never mention intent.

            user Request: ${params.prompt}

            `;

        const res = await llm.invoke(prompt);
        const content = extractText(res?.content);

        const project = typeof content === "string"
            ? renderProjectFiles(content)
            : { ai_response: "", artifacts: [] };

        return {
            ...params,
            ...project,
        };
    }

    return specialistReply(
        params,
        "You are Botato AI's coding specialist. Review, explain, debug, optimize, convert, and document code accurately. Honor the language the user requests and support Python, JavaScript, TypeScript, Java, C, C++, C#, Go, Rust, Ruby, PHP, Swift, Kotlin, Dart, SQL, Bash, and other suitable languages. Put complete code in fenced blocks tagged with the correct language. Do not claim to have run or executed code.",
        "coding",
    );
}

export default codingAgent;
