Feature: Finish a Pomodoro early
  As a person who got done before the time ran out
  I want to end the session as finished
  So that the log does not call it aborted

  Finish only ends the timer. A step is ticked Done on the board, not here.

  Scenario: Finish a running session early
    Given a 30 minute session on "Pay water bill" has run for 20 minutes
    When "Finish" is pressed
    Then the log has it as completed with 20:00 spent of 30 minutes
    And the clock moves to the break

  Scenario: Finish a paused session
    Given a session was paused after 10 minutes, an hour ago
    When "Finish" is pressed
    Then the log has it as completed with 10:00 spent

  Scenario: Finish the quick timer early
    Given the quick timer has run for 1 minute
    When "Finish" is pressed
    Then the log has "Quick task" as completed
    And the clock goes back to the work length

  Scenario: Nothing to finish
    Given no session is started, or a break is on the clock
    Then there is no "Finish" button
    And nothing is logged
