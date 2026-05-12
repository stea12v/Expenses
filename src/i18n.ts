import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      appName: 'SPENDLY',
      userName: 'Ahmed Sarmini',
      goodMorning: 'Good Morning',
      goodEvening: 'Good Evening',
      appTagline: 'Your AI-Powered Financial Assistant',
      dashboard: 'Home Page',
      expenses: 'Expenses',
      settings: 'Settings',
      addExpense: 'Add Expense',
      expenseName: 'Expense Name',
      expenseNamePlaceholder: 'Morning Coffee',
      amount: 'Amount',
      enterAmount: 'Enter Amount',
      category: 'Category',
      date: 'Date',
      time: 'Time',
      save: 'Save',
      cancel: 'Cancel',
      customCategory: 'Custom Category',
      enterCategory: 'Enter Category Name',
      insights: {
        nightPeak: 'You usually spend more at night',
        afternoonPeak: 'Your peak spending time is in the afternoon',
        morningPeak: 'You usually spend more in the morning'
      },
      recommendations: 'Recommendations',
      summary: 'Summary',
      weekly: 'Weekly',
      monthly: 'Monthly',
      language: 'Language',
      theme: 'Theme',
      light: 'Light',
      dark: 'Dark',
      arabic: 'Arabic',
      english: 'English',
      categories: {
        food: 'Food',
        transport: 'Transport',
        shopping: 'Shopping',
        bills: 'Bills',
        entertainment: 'Entertainment',
        other: 'Other'
      },
      noExpenses: 'No expenses yet. Start by adding one!',
      aiThinking: 'AI is thinking...',
      scanReceipt: 'Scan Receipt',
      totalSpending: 'Total Spending',
      currency: 'SAR',
      recentTransactions: 'Recent Transactions',
      balance: 'Account Balance',
      income: 'Monthly Income',
      currentBalance: 'Current Balance',
      setBalance: 'Set Income/Balance',
      balanceSystem: 'Balance Tracking System',
      balanceMode: 'Balance Mode',
      yearly: 'Yearly',
      open: 'Open (No Reset)',
      savingsGoal: 'Savings Goal',
      savingsTarget: 'Savings Target',
      enableSavings: 'Enable Savings Goal',
      resetBalance: 'Reset Balance',
      lowBalanceAlert: 'Your balance is about to run out',
      remaining: 'Remaining',
      spent: 'Spent',
      savingsProgress: 'Savings Progress',
      balanceSettings: 'Balance Settings',
      savingsSettings: 'Savings Settings',
      edit: 'Edit',
      delete: 'Delete',
      deleteConfirm: 'Are you sure you want to delete this expense?',
      editExpense: 'Edit Expense',
      bulkDelete: 'Delete Selected',
      bulkDeleteConfirm: 'Are you sure you want to delete {{count}} selected expenses?',
      insufficientBalance: 'Insufficient balance to add this expense',
      manualDate: 'Manual Date',
      rateLimitExceeded: 'AI limit reached. Please try again later.',
      selectAll: 'Select All',
      deselectAll: 'Deselect All',
      analytics: 'Analysis',
      currencyLabel: 'Currency',
      currencies: {
        SAR: 'Saudi Riyal',
        SYP: 'Syrian Pound',
        USD: 'US Dollar'
      },
      currencySymbols: {
        SAR: 'SAR',
        SYP: 'SYP',
        USD: '$'
      },
      ranges: {
        daily: 'Daily',
        monthly: 'Monthly',
        yearly: 'Yearly'
      },
      avgSpending: 'Avg. Spending',
      smartInsight: 'Smart Insight',
      insightsTitle: 'Smart Insights',
      analyticsInsights: {
        highSpending: 'Your spending is high this period',
        goodSaving: 'You are doing great at saving!'
      },
      dateTime: 'Date & Time',
      periods: {
        morning: 'Morning',
        afternoon: 'Afternoon',
        night: 'Night'
      },
      analyticsViews: {
        charts: 'Charts',
        timeline: 'Timeline',
        heatmap: 'Heatmap'
      },
      spendingHeatmap: 'Spending Heatmap',
      noSpendDays: 'No Spend Days',
      spendingStreak: 'Spending Streak',
      less: 'Less',
      more: 'More',
      months: {
        0: 'Jan', 1: 'Feb', 2: 'Mar', 3: 'Apr', 4: 'May', 5: 'Jun',
        6: 'Jul', 7: 'Aug', 8: 'Sep', 9: 'Oct', 10: 'Nov', 11: 'Dec'
      },
      getSmartSuggestion: 'Get Smart Suggestion',
      discussSuggestion: 'Discuss this suggestion',
      quickReplies: {
        alternative: 'Give me an alternative',
        saveMore: 'How to save more?',
        isNormal: 'Is this normal?'
      },
      suggestionsTitle: 'AI Suggestions',
      chatWithAI: 'Chat with AI',
      continueChat: 'Continue conversation',
      savedConversation: 'Saved Conversation',
      newChat: 'New Chat',
      shortcuts: 'Shortcuts',
      shortcutLabels: {
        add: 'Add',
        scan: 'Scan',
        voice: 'Voice'
      },
      topWeeklyExpenses: 'Top 5 Expenses This Week',
      topMonthlyExpenses: 'Top 5 Expenses This Month',
      topAllTimeExpenses: 'Top 5 Highest Expenses',
      addAccount: 'Add Account',
      initialBalance: 'Initial Balance',
      accountName: 'Account Name',
      selectAccount: 'Select Account',
      accounts: 'Accounts',
      editAccount: 'Edit Account',
      deleteAccount: 'Delete Account',
      confirmDelete: 'Are you sure you want to delete this account?',
      healthy: 'Healthy',
      lowBalance: 'Low Balance',
      hero: {
        remaining: 'Remaining',
        spent: 'Spent',
        spentPercentage: '{{percent}}% spent',
        statusHealthy: 'You are within the normal limit',
        statusWarning: 'Attention, your spending is high',
        today: 'Today',
        week: 'Week',
        month: 'Month',
        active: 'Active',
        accountType: 'Account Type: Current',
        hello: 'Hello'
      },
      auth: {
        getStarted: 'Get started',
        tagline: 'Start taking control of your finances!',
        haveAccount: 'You have account?',
        signIn: 'Sign in',
        welcomeBack: 'Welcome Back',
        createAccount: 'Create Account',
        loginDesc: 'Enter your credentials to access your dashboard',
        signupDesc: 'Join us to start managing your finances elegantly',
        fullName: 'Full Name',
        email: 'Email Address',
        password: 'Password',
        orContinue: 'Or continue with',
        noAccount: "Don't have an account? Sign up",
        alreadyAccount: "Already have an account? Sign in"
      },
      preferences: 'Preferences',
      financialSettings: 'Financial Settings',
      dangerZone: 'Danger Zone',
      resetData: 'Reset All Data',
      resetDataDesc: 'Permanently delete all expenses and reset balance to zero. This action cannot be undone.',
      confirmReset: 'Yes, Delete All',
      dataResetSuccess: 'Data reset successfully',
      currencyDesc: 'Select your primary currency',
      balanceDesc: 'Track expenses against a budget',
      savingsDesc: 'Set a target to save money',
      reset: 'Reset',
      activeSavings: 'Active Savings System',
      savingsMode: 'Savings Mode',
      savingsTargetExceeded: 'You have exceeded your savings limit!',
      targetExceedsBalance: 'Target cannot exceed available balance',
      savings: 'Savings',
      spaces: {
        title: 'Financial Spaces',
        subscriptions: 'Subscriptions',
        bills: 'Bills',
        income: 'Income',
        daily: 'Daily Expenses',
        travel: 'Travel & Events',
        savings: 'Savings',
        insight: '{{count}} records',
        thisMonth: 'This month',
        spent: 'Spent',
        earned: 'Earned',
        saved: 'Saved',
        remaining: 'Remaining',
        unpaid: 'Unpaid',
        paid: 'Paid',
        progress: 'Progress',
        target: 'Target',
        addRecord: 'Add Record',
        fields: {
          name: 'Name',
          amount: 'Amount',
          date: 'Date',
          note: 'Note',
          billingCycle: 'Billing Cycle',
          nextBilling: 'Next Billing Date',
          dueDate: 'Due Date',
          status: 'Status',
          source: 'Source',
          targetAmount: 'Target Amount',
          currentSaved: 'Current Saved',
          eventName: 'Event Name',
          monthly: 'Monthly',
          yearly: 'Yearly',
          salary: 'Salary',
          freelance: 'Freelance',
          paidStatus: 'Paid',
          unpaidStatus: 'Unpaid'
        },
        notifications: {
          subscriptionReminder: 'Subscription will be deducted tomorrow',
          billDue: 'Bill is due soon',
          billOverdue: 'Bill is overdue!'
        }
      }
    }
  }
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: 'en',
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;
