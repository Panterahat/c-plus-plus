
import math
import matplotlib.pyplot as plt

# ==========================================
# PROBLEM 1: HUSBANDS AND WIVES AGES
# ==========================================

print("\nPROBLEM 1: AGE CORRELATION")

husband = [40, 30, 60, 45, 60, 28, 21, 48, 50, 60]
wife = [25, 35, 30, 40, 50, 18, 30, 40, 52, 55]

def correlation(x, y):
    mx = sum(x) / len(x)
    my = sum(y) / len(y)

    numerator = sum((a-mx)*(b-my)
                    for a,b in zip(x,y))

    denominator = math.sqrt(
        sum((a-mx)**2 for a in x) *
        sum((b-my)**2 for b in y)
    )

    return numerator / denominator

print("Husband ages:", husband)
print("Wife ages:", wife)

r1 = correlation(husband, wife)

print("Correlation coefficient =", round(r1,4))
print("Comment: Positive correlation between husbands' and wives' ages.")


# ==========================================
# PROBLEM 2: JUDGE A AND JUDGE B
# ==========================================

print("\nPROBLEM 2: JUDGES' MARKS")

judge_A = [50, 99, 69, 69, 50, 69, 85]
judge_B = [70, 100, 100, 70, 75, 75, 100]

print("Judge A marks:", judge_A)
print("Judge B marks:", judge_B)

r2 = correlation(judge_A, judge_B)

print("Correlation coefficient =", round(r2,4))
print("Comment: Strong positive correlation between Judge A and Judge B.")

# ==========================================
# PROBLEM 3: INVESTMENT AND PROFIT
# ==========================================

print("\nPROBLEM 3: LINEAR REGRESSION")

investment = [80, 89, 90, 100, 40, 50, 30, 8]
profit = [9.5, 10, 8, 11, 3.5, 6, 3.5, 0.5]

n = len(investment)

mean_x = sum(investment)/n
mean_y = sum(profit)/n

b = sum((x-mean_x)*(y-mean_y)
        for x,y in zip(investment,profit)) / sum(
            (x-mean_x)**2 for x in investment
        )

a = mean_y - b*mean_x

print("Regression equation:")
print(f"Profit = {a:.6f} + {b:.6f} * Investment")

# Predict profit at Tk. 125 million investment

x = 125
predicted_profit = a + b*x

print("Investment =", x, "million Tk")
print("Predicted profit =", round(predicted_profit,4),
      "million Tk")


# ==========================================
# SCATTER PLOTS
# ==========================================

fig, axes = plt.subplots(1, 3, figsize=(15, 5))

datasets = [
    (husband, wife, "Husbands and Wives",
     "Husband Age", "Wife Age"),

    (judge_A, judge_B, "Judge A and Judge B",
     "Judge A Marks", "Judge B Marks"),

    (investment, profit, "Investment and Profit",
     "Investment (Million Tk)", "Profit (Million Tk)")
]

for ax, (xdata, ydata, title, xlabel, ylabel) in zip(
        axes, datasets):

    ax.scatter(xdata, ydata)

    mx = sum(xdata)/len(xdata)
    my = sum(ydata)/len(ydata)

    slope = sum((x-mx)*(y-my)
                for x,y in zip(xdata,ydata)) / sum(
                    (x-mx)**2 for x in xdata
                )

    intercept = my - slope*mx

    xline = [min(xdata), max(xdata)]
    yline = [intercept+slope*x for x in xline]

    ax.plot(xline, yline)

    ax.set_title(title)
    ax.set_xlabel(xlabel)
    ax.set_ylabel(ylabel)
    ax.grid(True)

plt.tight_layout()
plt.savefig("assignment_scatterplots.png")
plt.show()

print("\nAll three scatter plots generated successfully.")
