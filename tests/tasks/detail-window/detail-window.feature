Feature: One window for a task or a step
  As a person managing a task
  I want everything about it in one centred window
  So that I never scroll sideways or hunt for a setting

  The same window opens from the dashboard and from the backlog.

  Scenario: Open from either page
    Given "Update CV" is on the dashboard
    When its card is clicked on the dashboard
    Then the window shows "Update CV"
    When it is clicked on the backlog page
    Then the same window shows "Update CV"

  Scenario: Close it
    Given the window is open
    When Esc is pressed, or the dimmed area around it is clicked
    Then the window closes
    And changes typed in it are kept

  Scenario: Open a step from its task
    Given the window shows "Trip" with the steps "Pick dates" and "Book train"
    When "Book train" or its row is clicked
    Then the window shows the step "Book train" with its notes, links and comments
    And "Trip" above the title leads back

  Scenario: Go back from a step
    Given "Book train" was opened from inside "Trip"
    When "Back" is pressed
    Then the window shows "Trip"
    And there is no "Back" button

  Scenario: Back returns to the same place
    Given "Trip" is scrolled down to step 8, with its finished steps unfolded
    When step 8 is opened and "Back" is pressed
    Then "Trip" is scrolled to where it was, with its finished steps still unfolded

  Scenario: Every other window opens at the top
    Given "Trip" is scrolled down
    When a step is opened, or the window is closed and "Trip" opened again
    Then the window starts at the top

  Scenario: Nowhere to go back to
    When the step "Book train" is opened straight from a page
    Then there is no "Back" button

  Scenario: Closing forgets the way back
    Given "Book train" was opened from inside "Trip"
    When the window is closed and "Book train" is opened from a page
    Then there is no "Back" button

  Scenario: A step's own buttons do not open it
    Given the window shows "Trip"
    When the drag handle, "+" or "⋯" on "Book train" is used
    Then the window still shows "Trip"

  Scenario: Rename a step without opening it
    Given the window shows "Trip"
    When the pencil on "Book train" is clicked, "Book tickets" is typed and Enter is pressed
    Then the step is called "Book tickets"
    And the window still shows "Trip"

  Scenario: See which steps hold something
    Given "Book train" has notes, 1 link and 2 comments, and "Pack" has nothing
    When the window shows "Trip"
    Then "Book train" is marked with notes, 1 link and 2 comments
    And "Pack" has no mark

  Scenario: A step that is a task of its own
    Given "Trip" holds the task "Visas", which has notes
    When the window shows "Trip"
    Then the step "Visas" is marked with notes

  Scenario: Long text never scrolls sideways
    Given a step with a 300 character title and a very long web link
    When the window is open
    Then the text wraps and there is no sideways scrollbar

  Scenario: Reorder steps that are in a line
    Given "Trip" has the steps "Pick dates" then "Book train" then "Pack"
    When "Pack" is dragged to the top
    Then the order is "Pack", "Pick dates", "Book train"
    And the dashboard shows the same order

  Scenario: Reorder steps that are side by side
    Given "Host dinner" has "Buy groceries" and "Clean house", then "Cook"
    When "Cook" is dragged to the top
    Then the order is "Cook", "Buy groceries", "Clean house"
    And "Cook" and "Buy groceries" are side by side, with "Clean house" after both

  Scenario: Older finished steps fold away
    Given "Pick dates" and "Book train" are done and "Pack" is open
    When the window shows "Trip"
    Then "Pick dates" is folded under "1 finished"
    And "Book train" and "Pack" are listed

  Scenario: A done step stays where it is
    Given "Pick dates" is done
    When "Pack" is dragged onto it
    Then it is refused and the order does not change

  Scenario: Add a step with Enter
    Given the window shows "Trip"
    When "Get tickets" is typed in "Add step" and Enter is pressed
    Then "Get tickets" is the last step

  Scenario: Add a link
    Given the window shows "Trip"
    When "https://irctc.co.in" is added under Links
    Then it shows as a chip that opens in a new tab

  Scenario: A link must be a web address
    When "my notes" is added under Links
    Then it is refused

  Scenario: Change the date and repeat of an existing task
    Given "Water plants" is in the backlog with no date
    When it is set to repeat every day
    Then it shows as due today

  Scenario: Change the pool
    Given "Learn Figma" is in Focus
    When it is set to Extra Time
    Then it is listed under Extra Time

  Scenario: One switch for the dashboard
    Given "Update CV" is in the backlog
    When "On Dashboard" is switched on
    Then the dashboard shows it
    When "On Dashboard" is switched off
    Then it is back in the backlog with its finished steps still finished

  Scenario Outline: Move a single step into a task that already exists
    Given "Finish Alex" has notes and is <where>
    And the task "Build a Hormozi advisor" has 2 steps
    When "hormozi" is typed under "Move to task" and the task is picked
    Then "Finish Alex" is its last step, notes and all
    And it is no longer on its own

    Examples:
      | where            |
      | in the backlog   |
      | on the dashboard |

  Scenario: Only tasks are offered
    Given the single step "Watch Hormozi video" and the finished task "Old Hormozi notes"
    When "hormozi" is typed under "Move to task"
    Then neither is offered

  Scenario Outline: Create the task while moving
    Given the step "Exercise app update" is <where>
    And no task is called "Exercise app"
    When "Exercise app" is typed under "Move to task" and "Create task" is picked
    Then the task "Exercise app" holds "Exercise app update"
    And it is <shown> the dashboard
    And one undo puts the step back

    Examples:
      | where            | shown  |
      | in the backlog   | not on |
      | on the dashboard | on     |

  Scenario: Create a task for a step that is already in one
    Given "Trip" holds "Save reels" and "Book"
    When "Save reels" is moved into the new task "Spiti trip"
    Then "Spiti trip" holds "Save reels"
    And "Trip" holds only "Book"

  Scenario: No second task of the same name
    Given the task "Build a Hormozi advisor"
    When "build a hormozi advisor" or the step's own name is typed under "Move to task"
    Then "Create task" is not offered

  Scenario: Move a step from one task to another
    Given "Trip" holds "Save reels" and "Book"
    When "Save reels" is moved to "Spiti trip"
    Then "Spiti trip" ends with "Save reels"
    And "Trip" holds only "Book"
