"use client";

import { Component, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ErrorPanel } from "@/components/common/error-panel";

type Props = { title: string; children: ReactNode; onRetry?: () => void };
type State = { error: (Error & { digest?: string }) | null };

class Boundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: unknown) {
    console.error(`[ui] block «${this.props.title}» failed`, error);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div data-testid="block-error">
        <ErrorPanel
          title={`Блок «${this.props.title}» не загрузился`}
          message="Остальная страница работает. Подробности — в журнале сервера."
          hint={
            error.digest ? `digest: ${error.digest}` : error.message || null
          }
          onRetry={() => {
            this.setState({ error: null });
            this.props.onRetry?.();
          }}
        />
      </div>
    );
  }
}

/**
 * Error boundary for one block of a page: a failure in a server component
 * inside it shows an error in place of that block only.
 */
export function BlockBoundary({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <Boundary title={title} onRetry={() => router.refresh()}>
      {children}
    </Boundary>
  );
}
