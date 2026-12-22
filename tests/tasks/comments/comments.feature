Feature: Comments
  As a person working through my tasks
  I want to leave myself dated comments on a task or a step
  So that I remember where I had got to

  Scenario: Comment on a step
    Given the step "Call Ravi" of "Place order"
    When I add "He wants the old invoice" and later "Sent the invoice"
    Then both show with their time, newest first

  Scenario: A comment needs words
    When an empty comment is added
    Then it is refused

  Scenario: Change and remove a comment
    Given "Call Ravi" has a comment
    When its text is edited
    Then the new text shows, marked as edited
    When it is deleted
    Then it is gone, and undo brings it back

  Scenario: Comments stay with a loose step
    Given "Renew passport" in the backlog has a comment
    When it is picked up and put back
    Then it still has the comment

  Scenario: Comments leave with a step taken out of its task
    Given "Call Ravi" has a comment
    When it is removed from "Place order"
    Then the loose step "Call Ravi" has the comment

  Scenario: See which items have comments
    Given "Call Ravi" has 2 comments
    Then its backlog row and its dashboard card show 2
    And searching the backlog for words in a comment finds it
