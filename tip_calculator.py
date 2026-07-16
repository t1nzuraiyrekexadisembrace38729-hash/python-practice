bill = float(input("Enter the bill amount: $"))
tip_percent = float(input("Enter the tip percentage (e.g. 15 for 15%): "))

tip = bill * (tip_percent / 100)
total = bill + tip

print("Tip amount: $" + str(round(tip, 2)))
print("Total amount: $" + str(round(total, 2)))
