Feature: Focus and Extra Time
  As a person with more ideas than time
  I want to set apart what I only do when I have extra time
  So that it does not crowd what matters

  Background:
    Given the loose steps "Pay rent" in "Admin" and "Explore Blender tools" in "Vault"

  Scenario: Everything starts as Focus
    Then both are listed under Focus
    And Extra Time is empty

  Scenario: A whole category goes to Extra Time
    When the category "Vault" is moved to Extra Time
    Then Focus lists "Pay rent"
    And Extra Time lists "Explore Blender tools"
    And a new step added to "Vault" is listed under Extra Time

  Scenario: One item differs from its category
    Given the category "Vault" is in Extra Time
    When "Explore Blender tools" is moved to Focus
    Then it is listed under Focus

  Scenario: Steps follow their task
    Given the task "Gate" made from "Pay rent" is moved to Extra Time
    Then the Steps section lists "Pay rent" under Extra Time

  Scenario: Picking up offers one group at a time
    Given the category "Vault" is in Extra Time
    Then "Pick up a task" under Extra Time offers only "Explore Blender tools"

  Scenario: Undo a moved item
    When "Pay rent" is moved to Extra Time and undo is pressed
    Then it is listed under Focus

  Scenario: A renamed category keeps its group
    Given the category "Vault" is in Extra Time
    When it is renamed "Ideas"
    Then "Explore Blender tools" is still listed under Extra Time

  Scenario: The last view is remembered
    Given Extra Time was viewed last
    When the app is opened again
    Then Extra Time is shown
