Feature: Task or step, as you choose
  As a person adding work
  I want to say whether it is a task or a step
  So that it lands where I expect, even before it has any steps

  Scenario: The choice has to be made
    Given a name is typed in "+ New Task / Step"
    When neither "Task" nor "Step" is picked
    Then it cannot be added

  Scenario: A task with no steps yet
    When "Plan Goa trip" is added as a Task
    Then it is listed under Tasks with 0 steps
    And it is not listed under Steps or in Quick wins

  Scenario: A step
    When "Call the bank" is added as a Step
    Then it is listed under Steps and not under Tasks

  Scenario Outline: A description typed while adding
    Given "Call the bank" is being added as a <kind>
    When "Ask about the card limit" is typed as its description and it is added
    Then opening it shows that description

    Examples:
      | kind |
      | Task |
      | Step |

  Scenario: An empty task on the dashboard
    Given the empty task "Plan Goa trip" is switched on the dashboard
    Then it has a box of its own with a place to add a step
    When it is put back
    Then it is still a task

  Scenario Outline: A task stays when its last step goes
    Given the task "Plan Goa trip" has the one step "Book flights"
    When the step is <gone>
    Then "Plan Goa trip" is still a task, with 0 steps

    Examples:
      | gone                  |
      | deleted               |
      | removed from the task |

  Scenario: Finish a task that has no steps
    Given the empty task "Plan Goa trip"
    When "Mark done" is pressed in its window
    Then it is finished
    And it can be reopened

  Scenario: Finish an empty task from the card that stands for it
    Given "Trip" holds the empty task "Visas"
    When "Done" is pressed on the "Visas" card
    Then "Visas" is finished

  Scenario: Make a step into a task
    Given the step "Plan Goa trip" has notes and a comment
    When "Make it a task" is pressed in its window
    Then it is a task with 0 steps, with the same notes and comment

  Scenario Outline: A held step cannot become a task
    Given the step "Plan Goa trip" is <held>
    When "Make it a task" is pressed
    Then it is refused: "Set it to Open first"

    Examples:
      | held    |
      | waiting |
      | blocked |
