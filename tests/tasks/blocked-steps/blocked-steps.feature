Feature: Mark a step as blocked
  As a person working through my tasks
  I want to mark a step I cannot move forward with, and say why
  So that I see at a glance which tasks are stuck

  Waiting means an agent or a person is working on it.
  Blocked means something got in the way and it cannot move now.
  Neither holds back the steps after it, unless one of them is switched to "Needs earlier steps done".

  Scenario: The next step carries on past a blocked one
    Given "Trip" has the steps "Pick dates" then "Book train" then "Pack", on the dashboard
    When "Pick dates" is done and "Book train" is set to Blocked
    Then "Pack" shows next, noting that "Book train" is still blocked

  Scenario: The same for a waiting step
    Given "Book train" is Waiting
    Then "Pack" shows next, noting that "Book train" is still waiting

  Scenario: A step that needs the earlier ones
    Given "Pack" has "Needs earlier steps done" switched on
    And "Book train" is Blocked
    Then "Pack" shows locked, naming "Book train"

  Scenario: The box keeps the stuck step and only the last finished one
    Given "Pick dates" is done, "Book train" is Blocked, then "Pack" and "Print tickets" are done
    Then the box shows "Book train", "Print tickets" and "Charge camera"
    And it says 1 finished step is hidden before "Book train" and 1 after it

  Scenario: The task stays until the stuck step is done
    Given every step but the blocked one is done
    Then the task is still on the dashboard

  Scenario: Count blocked tasks in the top bar
    Given one task on the dashboard has a Blocked step
    Then the top bar reads "1 Blocked"
    When it is pressed
    Then only that task's box is shown

  Scenario: Block a step with a reason
    Given "Place order" has the steps "Call Ravi" then "Send order", on the dashboard
    When "Call Ravi" is set to Blocked with the reason "Ravi is on leave for 5 days"
    Then "Call Ravi" shows Blocked with that reason, in red
    And the "Place order" box is marked as blocked
    And "Send order" shows next

  Scenario: Block a step in the middle that is not next yet
    Given "Trip" has the steps "Pick dates" then "Book train" then "Pack"
    When "Book train" is set to Blocked
    Then "Book train" shows Blocked
    And "Pick dates" is still next

  Scenario: Unblock
    Given "Call Ravi" is Blocked
    When it is set to Open
    Then it shows next
    And the box is no longer marked

  Scenario: A blocked step can be finished
    Given "Call Ravi" is Blocked
    When it is set to Done
    Then "Send order" shows next

  Scenario: Block from the backlog
    Given "Renew passport" is in the backlog, not on the dashboard
    When it is set to Blocked with the reason "Office closed"
    Then its backlog row shows Blocked
    When it is picked up
    Then it is still Blocked

  Scenario: Put back keeps the block
    Given "Call Ravi" is Blocked and "Place order" is on the dashboard
    When "Place order" is put back and picked up again
    Then "Call Ravi" is still Blocked with the same reason

  Scenario: A blocked loose step is not a quick win
    Given the loose step "Pay water bill" is Blocked
    Then it is not listed under Quick wins

  Scenario: A step added before a blocked one is allowed
    Given "Call Ravi" is Blocked
    When "Email his assistant" is added before it
    Then "Email his assistant" shows next
    And "Call Ravi" is still Blocked

  Scenario: A repeating task starts fresh
    Given a repeating task with a Blocked step
    When all its steps are done
    Then on its next date no step is Blocked

  Scenario: A done step cannot be blocked
    Given "Call Ravi" is done
    When it is set to Blocked
    Then it is refused

  Scenario: The agent can block and unblock
    When an agent asks to block "Call Ravi" because "Ravi is on leave"
    Then "Call Ravi" is Blocked with that reason
