import prisma from "../prisma/db.config.js"



export const tranferFunds = async (req, res) => {
   const toAccountId = Number(req.body.toAccountId);
   const amount = Number(req.body.amount);
   const noteInput = req.body.note;
   const fromAccountId = req.userId;

   if (!Number.isInteger(toAccountId) || toAccountId < 1 || !Number.isInteger(amount) || amount < 1) {
      return res.status(400).json({ message: "Enter a valid recipient and a whole amount greater than zero." });
   }
   if (noteInput !== undefined && noteInput !== null && typeof noteInput !== "string") {
      return res.status(400).json({ message: "The transfer note must be text." });
   }
   const note = typeof noteInput === "string" ? noteInput.trim() : "";
   if (note.length > 160) {
      return res.status(400).json({ message: "The transfer note must be 160 characters or fewer." });
   }
   if (toAccountId === fromAccountId) {
      return res.status(400).json({ message: "You can’t send money to your own account." });
   }

   try {
      const balances = await prisma.$transaction(async (tx) => {
         const sender = await tx.account.findUnique({ where: { userId: fromAccountId } });
         if (!sender) throw Object.assign(new Error("Your wallet account was not found."), { status: 404 });
         if (sender.balance < amount) throw Object.assign(new Error("Your balance is too low for this transfer."), { status: 400 });

         const recipient = await tx.account.findUnique({ where: { userId: toAccountId } });
         if (!recipient) throw Object.assign(new Error("The recipient’s wallet was not found."), { status: 404 });

         const [updatedSender, updatedRecipient] = await Promise.all([
            tx.account.update({ where: { userId: fromAccountId }, data: { balance: { decrement: amount } } }),
            tx.account.update({ where: { userId: toAccountId }, data: { balance: { increment: amount } } }),
         ]);
         await tx.walletTransaction.create({
            data: { senderId: fromAccountId, recipientId: toAccountId, amount, note: note || null },
         });
         return { sender: updatedSender.balance, recipient: updatedRecipient.balance };
      });

      return res.json({ message: "Transfer complete.", balance: balances.sender });
   } catch (err) {
      console.error("Transfer failed:", err);
      return res.status(err.status ?? 500).json({ message: err.status ? err.message : "The transfer could not be completed." });
   }
};

export const getTransactions = async (req, res) => {
   const userId = req.userId;

   try {
      const [transactions, sent, received] = await Promise.all([
         prisma.walletTransaction.findMany({
            where: { OR: [{ senderId: userId }, { recipientId: userId }] },
            include: {
               sender: { select: { id: true, username: true, firstName: true, lastName: true } },
               recipient: { select: { id: true, username: true, firstName: true, lastName: true } },
            },
            orderBy: { createdAt: "desc" },
         }),
         prisma.walletTransaction.aggregate({
            where: { senderId: userId },
            _sum: { amount: true },
            _count: { _all: true },
         }),
         prisma.walletTransaction.aggregate({
            where: { recipientId: userId },
            _sum: { amount: true },
            _count: { _all: true },
         }),
      ]);

      return res.json({
         summary: {
            totalSent: sent._sum.amount ?? 0,
            sentCount: sent._count._all,
            totalReceived: received._sum.amount ?? 0,
            receivedCount: received._count._all,
            transactionCount: transactions.length,
         },
         transactions: transactions.map((transaction) => {
            const isSent = transaction.senderId === userId;
            return {
               id: transaction.id,
               amount: transaction.amount,
               note: transaction.note,
               createdAt: transaction.createdAt,
               direction: isSent ? "sent" : "received",
               counterparty: isSent ? transaction.recipient : transaction.sender,
            };
         }),
      });
   } catch (err) {
      console.error("Could not load transaction history:", err);
      return res.status(500).json({ message: "Could not load your transactions." });
   }
};

export const findBalance = async (req, res) => {
   try {
      const account = await prisma.account.findUnique({ where: { userId: req.userId } });
      if (!account) return res.status(404).json({ message: "Wallet account not found." });
      return res.json({ balance: account.balance });
   } catch (err) {
      console.error("Could not load balance:", err);
      return res.status(500).json({ message: "Could not load your balance." });
   }
}
