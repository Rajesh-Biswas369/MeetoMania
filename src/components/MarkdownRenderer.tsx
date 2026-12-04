"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export function MarkdownRenderer({ content, className = "" }: MarkdownRendererProps) {
  return (
    <div
      className={`prose prose-invert prose-sm max-w-none break-words leading-relaxed
        prose-p:my-1.5 prose-p:text-[#F5F5F7] prose-headings:text-[#F5F5F7] prose-headings:font-semibold prose-headings:mt-3 prose-headings:mb-1.5
        prose-code:text-[#F5F5F7] prose-code:bg-[#1B1B21] prose-code:border prose-code:border-white/[0.08] prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:font-mono
        prose-pre:bg-[#09090B] prose-pre:border prose-pre:border-white/[0.08] prose-pre:rounded-xl prose-pre:p-3
        prose-ul:my-1.5 prose-ol:my-1.5 prose-li:my-0.5 prose-strong:text-white prose-a:text-[#EF233C]
        ${className}`}
    >
      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
