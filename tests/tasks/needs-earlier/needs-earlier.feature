Feature: A step is locked only when it needs the earlier steps
  As a person working through a task
  I want the order to guide me without stopping me
  So that only the steps that really must wait are locked

  Scenario: A step that does not need the earlier ones is never locked
    Given "Write the report" is not done
    When "Send the report" is added after it with the box unticked
    Then "Send the report" can be worked on

  Scenario: A step that needs the earlier ones is locked until they are done
    When "Send the report" is added with the box ticked
    Then it is locked
    When "Write the report" is done
    Then it can be worked on

  Scenario: The switch in the step window follows the same rule
    Given "Send the report" is after "Write the report"
    When "Needs earlier steps done" is switched on
    Then it is locked
    When it is switched off
    Then it can be worked on

  Scenario: The box is left as it was last set
    Given the box was ticked
    When the app is opened again
    Then the box is still ticked
    When it is unticked
    Then it stays unticked
