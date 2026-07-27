// ============================================
// ASCII Art & Banners
// ============================================

const AsciiArt = {
  logo: `
 ████████╗███████╗██████╗ ███╗   ███╗██╗███╗   ██╗ █████╗ ██╗     
 ╚══██╔══╝██╔════╝██╔══██╗████╗ ████║██║████╗  ██║██╔══██╗██║     
    ██║   █████╗  ██████╔╝██╔████╔██║██║██╔██╗ ██║███████║██║     
    ██║   ██╔══╝  ██╔══██╗██║╚██╔╝██║██║██║╚██╗██║██╔══██║██║     
    ██║   ███████╗██║  ██║██║ ╚═╝ ██║██║██║ ╚████║██║  ██║███████╗
    ╚═╝   ╚══════╝╚═╝  ╚═╝╚═╝     ╚═╝╚═╝╚═╝  ╚═══╝╚═╝  ╚═╝╚══════╝
              ███╗  ██╗  ██████╗ ██╗   ██╗███╗   ███╗███╗   ███╗██╗███████╗███████╗
              ██║  ██║  ██╔══██╗██║   ██║████╗ ████║████╗ ████║██║██╔════╝██╔════╝
              ██║  ███║ ██║  ██║██║   ██║██╔████╔██║██╔████╔██║██║█████╗  ███████╗
              ╚═╝  ██╔╝ ██║  ██║██║   ██║██║╚██╔╝██║██║╚██╔╝██║██║██╔══╝  ╚════██║
                   ██║  ██████╔╝╚██████╔╝██║ ╚═╝ ██║██║ ╚═╝ ██║██║███████╗███████║
                   ╚═╝  ╚═════╝  ╚═════╝ ╚═╝     ╚═╝╚═╝     ╚═╝╚═╝╚══════╝╚══════╝`,

  logoSmall: `
  ╔════════════════════════════════╗
  ║   TERMINAL  LUMINELT          ║
  ║   ________________________    ║
  ║  | >_ A guide for the     |   ║
  ║  |    rest of us           |   ║
  ║  |________________________|   ║
  ╚════════════════════════════════╝`,

  welcome: `
┌──────────────────────────────────────────────────────────┐
│  Welcome to Terminal Luminelt!                           │
│  ──────────────────────────────                          │
│  This interactive guide will teach you terminal basics   │
│  and git commands — no experience needed.                │
│                                                          │
│  Type commands below and watch what happens!             │
│  Type 'help' for a list of available commands.           │
└──────────────────────────────────────────────────────────┘`,

  lessonComplete: `
  ╔═══════════════════════════════════╗
  ║                                   ║
  ║   ★  LESSON COMPLETE!  ★         ║
  ║                                   ║
  ╚═══════════════════════════════════╝`,

  allDone: `
  ╔═══════════════════════════════════════╗
  ║                                       ║
  ║   🎉  YOU DID IT!  🎉               ║
  ║                                       ║
  ║   You've completed all lessons.       ║
  ║   You're a Terminal Luminelt grad!    ║
  ║                                       ║
  ║   Try the SANDBOX for free play →     ║
  ║                                       ║
  ╚═══════════════════════════════════════╝`,

  cowsay(text) {
    const maxLen = Math.min(text.length, 40);
    const lines = [];
    for (let i = 0; i < text.length; i += maxLen) {
      lines.push(text.substring(i, i + maxLen));
    }
    const width = Math.max(...lines.map(l => l.length));
    const border = '-'.repeat(width + 2);
    let balloon = ` ${border}\n`;
    lines.forEach((line, i) => {
      const padded = line.padEnd(width);
      if (lines.length === 1) {
        balloon += `< ${padded} >\n`;
      } else if (i === 0) {
        balloon += `/ ${padded} \\\n`;
      } else if (i === lines.length - 1) {
        balloon += `\\ ${padded} /\n`;
      } else {
        balloon += `| ${padded} |\n`;
      }
    });
    balloon += ` ${border}\n`;
    balloon += `        \\   ^__^\n`;
    balloon += `         \\  (oo)\\_______\n`;
    balloon += `            (__)\\       )\\/\\\n`;
    balloon += `                ||----w |\n`;
    balloon += `                ||     ||\n`;
    return balloon;
  },

  fortunes: [
    "\"Design is not just what it looks like. Design is how it works.\" — Steve Jobs",
    "\"The terminal is mightier than the mouse.\" — Ancient Dev Proverb",
    "\"There are 10 types of people: those who understand binary and those who don't.\"",
    "\"It works on my machine.\" — Every developer ever",
    "\"git push --force: because who needs history anyway?\"",
    "\"CSS is easy. Said no one. Ever.\"",
    "\"A designer who can use the terminal is worth their weight in npm packages.\"",
    "\"sudo make me a sandwich\" — xkcd",
    "\"There's no place like 127.0.0.1\"",
    "\"To understand recursion, you must first understand recursion.\"",
    "\"The best error message is the one that never shows up.\" — Thomas Fuchs",
    "\"First, solve the problem. Then, write the code.\" — John Johnson",
  ],
};
