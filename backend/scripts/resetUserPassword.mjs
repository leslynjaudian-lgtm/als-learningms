/**
 * Secure Developer Password Reset Utility
 * Usage (after verifying the user's identity):
 *   node backend/scripts/resetUserPassword.mjs <username>
 *
 * Prompts for a new password with masked input (never passed as CLI arg or logged),
 * enforces password strength, hashes with bcrypt (cost 12), updates the database,
 * and invalidates all existing JWT sessions for that user.
 */
import readline from 'node:readline';
import bcrypt from 'bcryptjs';
import prisma from '../src/config/prisma.js';

function promptHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const stdin = process.stdin;
    const onData = (char) => {
      const str = char.toString('utf8');
      if (str === '\r' || str === '\n' || str === '\u0004') {
        stdin.removeListener('data', onData);
      } else {
        process.stdout.clearLine?.(0);
        process.stdout.cursorTo?.(0);
        process.stdout.write(question);
      }
    };
    stdin.on('data', onData);
    rl.question(question, (answer) => {
      rl.close();
      console.log('');
      resolve(answer);
    });
  });
}

async function main() {
  const username = process.argv[2]?.trim();
  if (!username) {
    console.error('Usage: node backend/scripts/resetUserPassword.mjs <username>');
    process.exit(1);
  }

  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) {
    console.error(`User "${username}" not found.`);
    process.exit(1);
  }

  const newPassword = await promptHidden(`Enter new password for "${username}" (min 12 chars): `);
  const confirmPassword = await promptHidden('Confirm new password: ');

  if (!newPassword || newPassword.length < 12) {
    console.error('Password must be at least 12 characters long.');
    process.exit(1);
  }
  if (newPassword !== confirmPassword) {
    console.error('Passwords do not match.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const invalidatedAt = String(Date.now());

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    }),
    prisma.systemSetting.upsert({
      where: { key: `session_invalidated_at_${user.id}` },
      create: {
        key: `session_invalidated_at_${user.id}`,
        value: invalidatedAt,
        description: `Session invalidation timestamp after password reset for user ${user.id}`,
      },
      update: {
        value: invalidatedAt,
      },
    }),
  ]);

  console.log(`Password updated securely and all prior sessions invalidated for "${username}".`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error('Password reset failed:', err.message);
  process.exit(1);
});
