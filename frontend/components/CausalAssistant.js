"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const STARTER_PROMPTS = [
  "How do counterfactuals save discount margin?",
  "How is this different from broad campaign tools?",
  "What data do we need to get started?",
];

const INITIAL_ASSISTANT_MESSAGE = {
  role: "assistant",
  content:
    "Ask about counterfactual churn modeling, onboarding data requirements, D2C pricing tiers, or live metrics on your current page.",
};

export default function CausalAssistant() {
  const pathname = usePathname() || "/";
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([INITIAL_ASSISTANT_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorText, setErrorText] = useState("");
  const [liveMetrics, setLiveMetrics] = useState(null);

  const listEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    function handleMetricsEvent(event) {
      setLiveMetrics(event.detail || null);
    }

    function handleOpenEvent() {
      setIsOpen(true);
    }

    window.addEventListener("ccl:metrics", handleMetricsEvent);
    window.addEventListener("ccl:open-assistant", handleOpenEvent);
    return () => {
      window.removeEventListener("ccl:metrics", handleMetricsEvent);
      window.removeEventListener("ccl:open-assistant", handleOpenEvent);
    };
  }, []);

  useEffect(() => {
    if (isOpen && listEndRef.current) {
      listEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [isOpen, messages, isLoading]);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  async function sendQuestion(questionText) {
    const trimmed = questionText.trim();
    if (!trimmed || isLoading) return;

    const nextHistory = [...messages, { role: "user", content: trimmed }];
    setMessages(nextHistory);
    setInput("");
    setErrorText("");
    setIsLoading(true);

    const activeMetrics =
      liveMetrics ||
      (typeof window !== "undefined" ? window.__cclLiveMetrics : null);

    try {
      const res = await fetch(`${API_BASE}/agent/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextHistory.slice(-10),
          page_context: pathname,
          live_metrics: activeMetrics || undefined,
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply || "No response returned from the assistant.",
        },
      ]);
    } catch (err) {
      setErrorText(
        `FastAPI assistant unreachable (${err.message}). Start uvicorn on port 8000 and try again.`
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    sendQuestion(input);
  }

  return (
    <aside
      className="assistant-dock"
      aria-label="Causal Churn Lab product assistant"
    >
      {isOpen ? (
        <div
          className="assistant-drawer-outer"
          role="dialog"
          aria-label="Causal Churn Lab assistant"
        >
          <div className="assistant-drawer-inner">
            <div className="assistant-header">
              <div>
                <div className="assistant-title">
                  Causal Churn Lab assistant
                </div>
                <div className="assistant-context mono">
                  Route: {pathname}
                  {liveMetrics && liveMetrics.churn_probability !== undefined
                    ? ` | Risk: ${(Number(liveMetrics.churn_probability) * 100).toFixed(1)}%`
                    : ""}
                </div>
              </div>
              <div className="assistant-header-actions">
                <Link
                  href="/demo"
                  className="inline-link assistant-demo-link"
                  onClick={() => setIsOpen(false)}
                >
                  Schedule a walkthrough
                </Link>
                <button
                  type="button"
                  className="btn-ghost assistant-close-btn"
                  onClick={() => setIsOpen(false)}
                >
                  Close
                </button>
              </div>
            </div>

            <div className="assistant-messages">
              {messages.map((msg, idx) => (
                <div
                  key={`${msg.role}-${idx}`}
                  className={
                    msg.role === "user"
                      ? "assistant-bubble assistant-bubble-user"
                      : "assistant-bubble assistant-bubble-bot"
                  }
                >
                  {msg.content}
                </div>
              ))}
              {isLoading ? (
                <div className="assistant-bubble assistant-bubble-bot mono">
                  Drafting response...
                </div>
              ) : null}
              <div ref={listEndRef} />
            </div>

            <div className="assistant-starters">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="assistant-starter-btn"
                  disabled={isLoading}
                  onClick={() => sendQuestion(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>

            {errorText ? (
              <div className="assistant-error" role="alert">
                {errorText}
              </div>
            ) : null}

            <form onSubmit={handleFormSubmit} className="assistant-form">
              <label htmlFor="assistantInput" className="sr-only">
                Ask a question about Causal Churn Lab
              </label>
              <input
                ref={inputRef}
                id="assistantInput"
                type="text"
                className="field-input assistant-input"
                placeholder="Ask about pricing, DiCE, or live risk"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={isLoading}
              />
              <button
                type="submit"
                className="btn-primary assistant-send-btn"
                disabled={isLoading || !input.trim()}
              >
                Send
              </button>
            </form>
          </div>
        </div>
      ) : (
        <button
          id="assistant-trigger"
          type="button"
          className="assistant-trigger"
          onClick={() => setIsOpen(true)}
        >
          Ask about Causal Churn Lab
        </button>
      )}
    </aside>
  );
}
