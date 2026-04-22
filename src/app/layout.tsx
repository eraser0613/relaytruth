import type { Metadata } from "next";
import Link from "next/link";
import { Cormorant_Garamond, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "600", "700"],
});

const body = IBM_Plex_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600"],
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: {
    default: "RelayTruth",
    template: "%s · RelayTruth",
  },
  description: "审计 AI 中转接口是否真的提供其声称的模型。",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body className={`${display.variable} ${body.variable} ${mono.variable}`}>
        <div className="siteShell">
          <header className="siteHeader">
            <Link href="/" className="brand">
              <span className="brandMark">RT</span>
              <span className="brandText">
                <strong>RelayTruth</strong>
                <small>模型中转真实性实验室</small>
              </span>
            </Link>

            <nav className="siteNav" aria-label="主导航">
              <Link href="/">总览</Link>
              <Link href="/audits/new">新建检测</Link>
              <Link href="/reports/demo">示例报告</Link>
              <Link href="/studio">对话</Link>
            </nav>

            <Link href="/audits/new" className="navAction">
              开始检测
            </Link>
          </header>

          <div className="mainFrame">{children}</div>

          <footer className="siteFooter">
            <p>RelayTruth 把“模型声明”变成可追溯、可审计的证据链。</p>
            <span>面向中转站运营方、采购方与模型验证团队。</span>
          </footer>
        </div>
      </body>
    </html>
  );
}
