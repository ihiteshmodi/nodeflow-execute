Feature: Undo
  As a person who sometimes clicks the wrong thing
  I want to take back my last change
  So that nothing is marked finished by mistake

  Scenario: Undo a step marked done
    Given "Buy latch" is next
    When it is marked done
    And undo is pressed
    Then "Buy latch" is next again

  Scenario: Undo a finished task
    Given the starred task "Gate latch" has one open step
    When that step is marked done
    And undo is pressed
    Then "Gate latch" is back on the dashboard with its star

  Scenario: Undo moving a step between tasks
    Given a step was moved from "Photo spots" to "Winter outfits"
    When undo is pressed
    Then both tasks are as they were before

  Scenario: Undo goes back one change at a time
    Given "Video" and then "Buy latch" are marked done
    When undo is pressed twice
    Then "Video" and "Buy latch" are open

  Scenario: Only the last 50 changes are kept
    Given 51 changes were made
    When undo is pressed 50 times
    Then no further undo is offered
    And the first change is still there

  Scenario: Redo an undone change
    Given "Video" was marked done and then undone
    When redo is pressed
    Then "Video" is done again

  Scenario: A new change drops what could be redone
    Given "Video" was marked done and then undone
    When "Buy latch" is renamed
    Then no redo is offered

  Scenario: Undo a rename or a new item
    Given "Fix the gate" was renamed to "Gate"
    When undo is pressed
    Then it is called "Fix the gate" again

  Scenario: Undo a change to a routine
    Given the routine "Skin" was renamed, rescheduled or deleted
    When undo is pressed
    Then "Skin" is as it was before

  Scenario: Settings are not part of undo
    Given "Video" was marked done and then a timer length was changed
    When undo is pressed
    Then "Video" is open
    And the new timer length stays

  Scenario Outline: Keyboard shortcuts
    When <keys> is pressed outside a text box
    Then <effect>

    Examples:
      | keys           | effect                    |
      | Cmd+Z          | the last change is undone |
      | Ctrl+Z         | the last change is undone |
      | Shift+Cmd+Z    | it is redone              |
      | Ctrl+Y         | it is redone              |

  Scenario: Typing keeps its own undo
    When Cmd+Z is pressed inside a text box
    Then only the typing is undone

  Scenario: Nothing to undo
    Given nothing has been changed
    Then no undo or redo is offered
