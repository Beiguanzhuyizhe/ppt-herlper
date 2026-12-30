import { Component, type ReactNode } from 'react';
import { Alert, Button } from 'antd';

export default class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <Alert type="error" showIcon message="当前页面无法打开，可切换到其他页面。"
      action={<Button onClick={() => this.setState({ failed: false })}>重试</Button>} />;
  }
}
