import mongoose from "mongoose";
import { emitKeypressEvents } from "node:readline";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { env } from "../config/env";
import User from "../models/User";

type Keypress = {
  name?: string;
  ctrl?: boolean;
  meta?: boolean;
};

function readHidden(prompt: string): Promise<string> {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error("Owner management requires an interactive terminal.");
  }

  stdout.write(prompt);
  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  stdin.resume();

  return new Promise((resolve, reject) => {
    let value = "";

    const cleanup = () => {
      stdin.off("keypress", onKeypress);
      stdin.setRawMode(false);
      stdin.pause();
    };

    const onKeypress = (character: string, key: Keypress) => {
      if (key.ctrl && key.name === "c") {
        stdout.write("\n");
        cleanup();
        reject(new Error("Owner management cancelled."));
        return;
      }

      if (key.name === "return" || key.name === "enter") {
        stdout.write("\n");
        cleanup();
        resolve(value);
        return;
      }

      if (key.name === "backspace") {
        if (value.length > 0) {
          value = value.slice(0, -1);
          stdout.write("\b \b");
        }
        return;
      }

      if (character && !key.ctrl && !key.meta) {
        value += character;
        stdout.write("*");
      }
    };

    stdin.on("keypress", onKeypress);
  });
}

function validatePassword(password: string): void {
  if (password.length < 15) {
    throw new Error("The owner password must contain at least 15 characters.");
  }

  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("The owner password must not exceed 72 UTF-8 bytes.");
  }
}


async function promptForPassword(): Promise<string> {
  const password = await readHidden("Owner password: ");
  const confirmation = await readHidden("Confirm owner password: ");

  validatePassword(password);
  if (password !== confirmation) {
    throw new Error("The owner password confirmation does not match.");
  }

  return password;
}

async function bootstrapOwner(): Promise<void> {
  const existingOwner = await User.findOne({ isProtected: true });
  if (existingOwner) {
    throw new Error("A protected owner already exists. No account was created.");
  }

  const rl = createInterface({
    input: stdin,
    output: stdout,
    historySize: 0,
  });

  let username: string;
  let email: string;

  try {
    username = (await rl.question("Owner username: ")).trim();
    email = (await rl.question("Owner email: ")).trim().toLowerCase();
  } finally {
    rl.close();
  }

  if (!username || !email || !email.includes("@")) {
    throw new Error("A username and valid email address are required.");
  }

  const duplicateIdentity = await User.findOne({
    $or: [{ username }, { email }],
  });
  if (duplicateIdentity) {
    throw new Error("That username or email is already assigned.");
  }

  const password = await promptForPassword();

  const owner = new User({
    username,
    email,
    password,
    clearanceLevel: 1,
    permissions: [],
    isProtected: true,
  });
  await owner.save();

  const verifier = await User.findById(owner._id).select("+password");
  if (!verifier || !(await verifier.comparePassword(password))) {
    throw new Error("The owner was created, but password verification failed.");
  }

  console.log("Protected owner created and password hash verified.");
}

async function rotateOwnerPassword(): Promise<void> {
  const owner = await User.findOne({ isProtected: true });
  if (!owner) {
    throw new Error("No protected owner exists. Run the bootstrap command first.");
  }

  const password = await promptForPassword();
  owner.password = password;
  await owner.save();

  const verifier = await User.findById(owner._id).select("+password");
  if (!verifier || !(await verifier.comparePassword(password))) {
    throw new Error("The owner password was saved, but verification failed.");
  }

  console.log("Protected owner password rotated and verified.");
}

async function main(): Promise<void> {
  const mode = process.argv[2];
  if (mode !== "bootstrap" && mode !== "rotate-password") {
    throw new Error("Supported modes: bootstrap, rotate-password");
  }

  await mongoose.connect(env.mongoUri);

  try {
    await User.init();
    if (mode === "bootstrap") {
      await bootstrapOwner();
    } else {
      await rotateOwnerPassword();
    }
  } finally {
    await mongoose.connection.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});