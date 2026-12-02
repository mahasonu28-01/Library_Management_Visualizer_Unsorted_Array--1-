LIBRARY MANAGEMENT — UNSORTED ARRAY VISUALIZER

HOW TO OPEN
1. Extract the ZIP file.
2. Open the extracted folder.
3. Double-click index.html. It opens in your web browser.
4. No installation, server, or internet connection is required for the visualizer itself.

WHAT IT DEMONSTRATES
- Unsorted Array is the selected data structure.
- The array starts empty. There is no preset capacity of 100.
- Insert: a new book is appended at the next available index.
- Search: ISBN is searched using Linear Search from index 0.
- Delete: the ISBN is located, the record is removed, and later elements shift left.
- A–Z display: sorts a separate copy by book title. It does not rearrange the original array.
- Example books are optional and are loaded only when the button is clicked.

TIMER
The Operation Timer measures the execution time of Insert, Search, Delete, and A–Z Sort using the browser's performance.now() clock. It shows the most recent duration and the accumulated time across the current session. It is not a countdown. The visual scanning animation is intentionally excluded from the measured time.

NOTES
- ISBN values are treated as text so leading zeros are preserved.
- Duplicate ISBN entries are rejected.
- Searching or deleting a missing ISBN displays “No book found”.
- Reset clears books, timings, and the operation history.
- The comparison table presents typical time complexities for an unsorted array, a balanced BST, and a hash table. Only the unsorted array is implemented interactively.
