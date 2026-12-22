import { Component, type ReactNode } from "react";
import { t } from "../i18n";
import { Button } from "./controls";

interface GuardProps {
  children: ReactNode;
  /** What the button does besides trying again, such as closing a form. */
  onRetry?(): void;
}

/** Contains an unexpected error, so one broken part never leaves the whole table blank. */
export class Guard extends Component<GuardProps, { broken: boolean }> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="broken plate" role="alert">
        <p>{t.broken.text}</p>
        <Button
          onClick={() => {
            this.props.onRetry?.();
            this.setState({ broken: false });
          }}
        >
          {this.props.onRetry ? t.close : t.broken.retry}
        </Button>
      </div>
    );
  }
}
